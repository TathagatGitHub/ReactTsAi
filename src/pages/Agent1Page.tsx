import { useState } from "react";
import { pdfToText } from "../tools/pdfToText";
import { extractBrief } from "../tools/briefExtractTool";
import type { Brief } from "../schemas/brief";

function Agent1Page() {
  const [fileName, setFileName] = useState("");
  const [text, setText] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const [brief, setBrief] = useState<Brief | null>(null);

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
const handleExtract = async () => {
  setIsLoading(true);
  setError("");
  try {
    const result = await extractBrief(text);
    console.log("Extracted brief:", result);
    setBrief(result);
  } catch (err) {
    console.error(err);
    setError("Extraction failed: " + String(err));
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
            <button onClick={handleExtract} style={{ padding: "10px 20px", margin: "12px 0" }}>
                Extract brief (LLM)
            </button>

            {brief && (
                <pre style={{ whiteSpace: "pre-wrap", background: "#eef6ee", padding: "12px" }}>
                {JSON.stringify(brief, null, 2)}
                </pre>
                )
            }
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