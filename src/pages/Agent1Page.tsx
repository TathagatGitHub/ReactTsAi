import { useState } from "react";
import { pdfToText } from "../tools/pdfToText";

function Agent1Page() {
  const [fileName, setFileName] = useState("");
  const [text, setText] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setFileName(file.name);
    setText("");
    setError("");
    setIsLoading(true);

    try {
      const extracted = await pdfToText(file);
      setText(extracted);
    } catch (err) {
      console.error(err);
      setError("Could not read PDF: " + String(err));
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div style={{ padding: "40px", maxWidth: "700px", margin: "0 auto" }}>
      <h1>Agent 1 – Campaign Brief</h1>
      <p>Upload the campaign brief PDF.</p>

      <input type="file" accept="application/pdf" onChange={handleFile} />

      {isLoading && <p>Reading PDF…</p>}
      {error && <p style={{ color: "crimson" }}>{error}</p>}

      {text && (
        <>
          <h3>Extracted text from {fileName} ({text.length} characters)</h3>
          <pre style={{ whiteSpace: "pre-wrap", background: "#f5f5f5", padding: "12px" }}>
            {text}
          </pre>
        </>
      )}
    </div>
  );
}

export default Agent1Page;