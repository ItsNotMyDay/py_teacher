import Editor from "@monaco-editor/react";

export default function CodeEditor({
  value,
  onChange,
  readOnly = false,
  height = "330px",
  label = "Python editor"
}) {
  return (
    <div className="editor-frame" aria-label={label}>
      <div className="editor-toolbar">
        <div className="editor-file">
          <span className="python-mark">Py</span>
          <span>solution.py</span>
        </div>
        <span className="editor-language">Python 3.12</span>
      </div>
      <Editor
        height={height}
        language="python"
        theme="vs-dark"
        value={value}
        onChange={(nextValue) => onChange?.(nextValue ?? "")}
        options={{
          readOnly,
          minimap: { enabled: false },
          fontSize: 13,
          fontFamily: "'Fira Code', 'Cascadia Code', monospace",
          lineNumbers: "on",
          roundedSelection: false,
          scrollBeyondLastLine: false,
          automaticLayout: true,
          tabSize: 4,
          insertSpaces: true,
          wordWrap: "on",
          padding: { top: 16, bottom: 16 },
          renderLineHighlight: readOnly ? "none" : "line",
          scrollbar: { verticalScrollbarSize: 8, horizontalScrollbarSize: 8 }
        }}
      />
    </div>
  );
}
