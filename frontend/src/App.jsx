import { useState } from "react";
import axios from "axios";
import "./App.css";

const API_BASE = "http://localhost:8000";

function App() {
  const [file, setFile] = useState(null);
  const [uploadStatus, setUploadStatus] = useState("");
  const [documentId, setDocumentId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);

  const handleFileChange = (e) => {
    setFile(e.target.files[0]);
  };

  const handleUpload = async () => {
    if (!file) return;
    setUploadStatus("Uploading...");
    const formData = new FormData();
    formData.append("file", file);

    try {
      const res = await axios.post(`${API_BASE}/upload`, formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      setUploadStatus(res.data.message);
      setDocumentId(res.data.document_id);
      setMessages([]); // clear old chat when a new doc is uploaded
    } catch (err) {
      setUploadStatus("Upload failed: " + err.message);
    }
  };

  const handleSend = async () => {
    if (!input.trim()) return;
    if (!documentId) {
      setMessages((prev) => [
        ...prev,
        { role: "bot", text: "Please upload a PDF first." },
      ]);
      return;
    }

    const userMessage = { role: "user", text: input };
    setMessages((prev) => [...prev, userMessage]);
    setInput("");
    setLoading(true);

    try {
      const res = await axios.post(`${API_BASE}/chat`, {
        message: input,
        document_id: documentId,
      });
      setMessages((prev) => [...prev, { role: "bot", text: res.data.reply }]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        { role: "bot", text: "Error: " + err.message },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === "Enter") handleSend();
  };

  return (
    <div style={{ maxWidth: 600, margin: "40px auto", fontFamily: "sans-serif" }}>
      <h1>📄 PDF Chatbot</h1>

      <div style={{ marginBottom: 20, padding: 16, border: "1px solid #ccc", borderRadius: 8 }}>
        <h3>1. Upload a PDF</h3>
        <input type="file" accept="application/pdf" onChange={handleFileChange} />
        <button onClick={handleUpload} style={{ marginLeft: 10 }}>
          Upload
        </button>
        <p>{uploadStatus}</p>
      </div>

      <div style={{ padding: 16, border: "1px solid #ccc", borderRadius: 8 }}>
        <h3>2. Ask a question</h3>
        <div
          style={{
            height: 300,
            overflowY: "auto",
            border: "1px solid #eee",
            padding: 10,
            marginBottom: 10,
          }}
        >
          {messages.map((m, i) => (
            <div
              key={i}
              style={{
                textAlign: m.role === "user" ? "right" : "left",
                margin: "8px 0",
              }}
            >
              <span
                style={{
                  display: "inline-block",
                  padding: "8px 12px",
                  borderRadius: 12,
                  background: m.role === "user" ? "#DCF8C6" : "#F1F0F0",
                  maxWidth: "80%",
                  whiteSpace: "pre-wrap",
                }}
              >
                {m.text}
              </span>
            </div>
          ))}
          {loading && <p>Thinking...</p>}
        </div>
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Ask something about the PDF..."
          style={{ width: "80%", padding: 8 }}
        />
        <button onClick={handleSend} style={{ marginLeft: 10 }}>
          Send
        </button>
      </div>
    </div>
  );
}

export default App;