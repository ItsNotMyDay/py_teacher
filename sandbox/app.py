import os
import shutil
import time
import uuid
from pathlib import Path

import docker
from docker.errors import DockerException, ImageNotFound
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel, Field

RUNNER_IMAGE = os.getenv("RUNNER_IMAGE", "pyteacher-python-runner:latest")
HOST_WORKSPACE = Path(os.getenv("RUNNER_HOST_WORKSPACE", ""))
WORKSPACE = Path(os.getenv("SANDBOX_WORKSPACE", "/workspace"))
MAX_CODE_LENGTH = 20_000
MAX_OUTPUT_BYTES = 64_000
client = docker.from_env()
app = FastAPI(title="PyTeacher Sandbox", docs_url=None, redoc_url=None)


class ExecuteRequest(BaseModel):
    code: str = Field(max_length=MAX_CODE_LENGTH)
    timeout_seconds: int = Field(default=5, ge=1, le=10)


@app.get("/health")
def health():
    try:
        client.ping()
    except DockerException as exc:
        raise HTTPException(status_code=503, detail="Docker runtime is unavailable") from exc
    if not HOST_WORKSPACE.is_absolute():
        raise HTTPException(status_code=503, detail="Host workspace path is not configured")
    if not WORKSPACE.is_dir() or not os.access(WORKSPACE, os.W_OK):
        raise HTTPException(status_code=503, detail="Sandbox workspace is not mounted or writable")
    return {"status": "ok"}


@app.post("/execute")
def execute(body: ExecuteRequest):
    run_id = uuid.uuid4().hex
    run_dir = WORKSPACE / run_id
    run_dir.mkdir(parents=True, mode=0o755)
    (run_dir / "main.py").write_text(body.code, encoding="utf-8")

    # Docker resolves bind-mount sources on the host, not inside this service container.
    host_run_dir = str(HOST_WORKSPACE / run_id)
    container = None
    timed_out = False
    output_limited = False
    stdout = ""
    stderr = ""
    exit_code = 125

    try:
        container = client.containers.run(
            image=RUNNER_IMAGE,
            command=["-I", "/workspace/main.py"],
            detach=True,
            working_dir="/workspace",
            volumes={host_run_dir: {"bind": "/workspace", "mode": "ro"}},
            network_disabled=True,
            mem_limit="128m",
            nano_cpus=500_000_000,
            pids_limit=32,
            read_only=True,
            tmpfs={"/tmp": "rw,noexec,nosuid,size=16m"},
            user="65534:65534",
            cap_drop=["ALL"],
            security_opt=["no-new-privileges:true"],
            environment={
                "PYTHONDONTWRITEBYTECODE": "1",
                "PYTHONUNBUFFERED": "1",
                "HOME": "/tmp",
            },
            log_config=docker.types.LogConfig(
                type="json-file",
                config={"max-size": "1m", "max-file": "1"},
            ),
        )

        deadline = time.monotonic() + body.timeout_seconds
        while time.monotonic() < deadline:
            container.reload()
            if container.status == "exited":
                break
            time.sleep(0.08)
        else:
            timed_out = True
            try:
                container.kill()
            except DockerException:
                pass

        try:
            container.wait(timeout=2)
        except DockerException:
            pass

        stdout_bytes = container.logs(stdout=True, stderr=False)
        stderr_bytes = container.logs(stdout=False, stderr=True)
        output_limited = (
            len(stdout_bytes) > MAX_OUTPUT_BYTES or len(stderr_bytes) > MAX_OUTPUT_BYTES
        )
        stdout = stdout_bytes[:MAX_OUTPUT_BYTES].decode("utf-8", errors="replace")
        stderr = stderr_bytes[:MAX_OUTPUT_BYTES].decode("utf-8", errors="replace")
        container.reload()
        exit_code = container.attrs.get("State", {}).get("ExitCode", 125)
    except ImageNotFound as exc:
        raise HTTPException(
            status_code=503,
            detail="Runner image is missing. Rebuild the Docker Compose services.",
        ) from exc
    except DockerException as exc:
        raise HTTPException(status_code=503, detail="Could not start the isolated runner") from exc
    finally:
        if container is not None:
            try:
                container.remove(force=True)
            except DockerException:
                pass
        shutil.rmtree(run_dir, ignore_errors=True)

    if output_limited:
        stderr = (stderr + "\n[Output truncated at 64 KB per stream]").strip()

    return {
        "exit_code": exit_code,
        "stdout": stdout,
        "stderr": stderr,
        "timed_out": timed_out,
        "output_limited": output_limited,
    }
