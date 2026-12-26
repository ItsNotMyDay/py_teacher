async function request(path, options = {}) {
  const response = await fetch("/api" + path, {
    headers: {
      "Content-Type": "application/json",
      ...(options.headers || {})
    },
    ...options
  });

  if (!response.ok) {
    let message = "Не удалось выполнить запрос";
    try {
      const payload = await response.json();
      message = payload.detail || message;
    } catch {
      // The response may not contain JSON.
    }
    throw new Error(message);
  }

  return response.json();
}

export const api = {
  dashboard: () => request("/dashboard"),
  courses: () => request("/courses"),
  course: (slug) => request("/courses/" + encodeURIComponent(slug)),
  lesson: (id) => request("/lessons/" + id),
  startLesson: (id) => request("/lessons/" + id + "/start", { method: "POST" }),
  submit: (id, code) => request("/exercises/" + id + "/submit", {
    method: "POST",
    body: JSON.stringify({ code })
  })
};
