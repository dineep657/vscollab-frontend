import { useEffect, useState } from "react";
import "./App.css";
import io from "socket.io-client";
import Editor from "@monaco-editor/react";

const socket = io("https://collaborative-code-editor-backnd.onrender.com");

const App = () => {
  const [joined, setJoined] = useState(false);
  const [roomId, setRoomId] = useState("");
  const [userName, setUserName] = useState("");
  const [language, setLanguage] = useState("javascript");
  const [code, setCode] = useState("// start code here");
  const [copySuccess, setCopySuccess] = useState("");
  const [users, setUsers] = useState([]);
  const [typing, setTyping] = useState("");
  const [output, setOutPut] = useState("");
  const [outputStatus, setOutputStatus] = useState("");
  const [version, setVersion] = useState("*");
  const [files, setFiles] = useState([{ name: "main.js", content: "// start code here" }]);
  const [activeFile, setActiveFile] = useState("main.js");
  const [theme, setTheme] = useState("vs-dark");
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  const getUserColor = (userName) => {
    const colors = ['#007acc', '#4ECDC4', '#FFD700', '#FF6B6B', '#45B7D1', '#96CEB4', '#DDA0DD'];
    let hash = 0;
    for (let i = 0; i < userName.length; i++) {
      hash = userName.charCodeAt(i) + ((hash << 5) - hash);
    }
    return colors[Math.abs(hash) % colors.length];
  };

  useEffect(() => {
    socket.on("userJoined", (users) => setUsers(users));
    socket.on("codeUpdate", (newCode) => setCode(newCode));
    socket.on("userTyping", (user) => {
      setTyping(`${user.slice(0, 8)}... is Typing`);
      setTimeout(() => setTyping(""), 2000);
    });
    socket.on("languageUpdate", (newLanguage) => setLanguage(newLanguage));
    socket.on("codeResponse", (response) => {
      const outputText = response?.run?.output || "";
      setOutPut(outputText);
      setOutputStatus(response?.run?.stderr ? "error" : "success");
    });
    socket.on("fileCreated", (file) => setFiles(prev => [...prev, file]));
    socket.on("themeChanged", (newTheme) => setTheme(newTheme));

    return () => {
      socket.off("userJoined");
      socket.off("codeUpdate");
      socket.off("userTyping");
      socket.off("languageUpdate");
      socket.off("codeResponse");
      socket.off("fileCreated");
      socket.off("themeChanged");
    };
  }, []);

  useEffect(() => {
    const handleBeforeUnload = () => socket.emit("leaveRoom");
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, []);

  const joinRoom = () => {
    if (roomId && userName) {
      socket.emit("join", { roomId, userName });
      setUsers([userName]);
      setJoined(true);
    }
  };

  const leaveRoom = () => {
    socket.emit("leaveRoom");
    setJoined(false);
    setRoomId("");
    setUserName("");
    setCode("// start code here");
    setLanguage("javascript");
    setOutPut("");
    setOutputStatus("");
    setFiles([{ name: "main.js", content: "// start code here" }]);
    setActiveFile("main.js");
    setSidebarCollapsed(false);
  };

  const copyRoomId = () => {
    navigator.clipboard.writeText(roomId);
    setCopySuccess("Copied!");
    setTimeout(() => setCopySuccess(""), 2000);
  };

  const handleCodeChange = (newCode) => {
    setCode(newCode);
    socket.emit("codeChange", { roomId, code: newCode });
    socket.emit("typing", { roomId, userName });
  };

  const handleLanguageChange = (e) => {
    const newLanguage = e.target.value;
    setLanguage(newLanguage);
    socket.emit("languageChange", { roomId, language: newLanguage });
  };

  const runCode = () => {
    socket.emit("compileCode", { code, roomId, language, version });
  };

  const createNewFile = () => {
    const fileName = prompt("Enter file name (with extension):");
    if (fileName) {
      const newFile = { 
        name: fileName, 
        content: `// ${fileName} - created at ${new Date().toLocaleTimeString()}` 
      };
      setFiles(prev => [...prev, newFile]);
      socket.emit("fileCreated", { roomId, file: newFile });
    }
  };

  const switchFile = (fileName) => {
    const file = files.find(f => f.name === fileName);
    if (file) {
      setActiveFile(fileName);
      setCode(file.content);
    }
  };

  const formatCode = () => {
    const formatted = code
      .replace(/\s+/g, ' ')
      .replace(/\s*\{\s*/g, ' { ')
      .replace(/\s*\}\s*/g, ' } ')
      .replace(/\s*\(\s*/g, ' ( ')
      .replace(/\s*\)\s*/g, ' ) ');
    
    setCode(formatted);
    socket.emit("codeChange", { roomId, code: formatted });
  };

  const toggleTheme = () => {
    const newTheme = theme === "vs-dark" ? "vs-light" : "vs-dark";
    setTheme(newTheme);
    socket.emit("themeChange", { roomId, theme: newTheme });
  };

  const toggleSidebar = () => {
    setSidebarCollapsed(!sidebarCollapsed);
  };

  const runTestCode = () => {
    const testCodes = {
      javascript: "console.log('Hello from JavaScript!');\nconst numbers = [1, 2, 3, 4, 5];\nconst sum = numbers.reduce((a, b) => a + b, 0);\nconsole.log('Sum of numbers:', sum);",
      python: "print('Hello from Python!')\nnumbers = [1, 2, 3, 4, 5]\ntotal = sum(numbers)\nprint(f'Sum of numbers: {total}')",
      java: "public class Main {\n    public static void main(String[] args) {\n        System.out.println(\"Hello from Java!\");\n        int[] numbers = {1, 2, 3, 4, 5};\n        int sum = 0;\n        for (int num : numbers) {\n            sum += num;\n        }\n        System.out.println(\"Sum of numbers: \" + sum);\n    }\n}",
      cpp: "#include <iostream>\n#include <vector>\nusing namespace std;\n\nint main() {\n    cout << \"Hello from C++!\" << endl;\n    vector<int> numbers = {1, 2, 3, 4, 5};\n    int sum = 0;\n    for (int num : numbers) {\n        sum += num;\n    }\n    cout << \"Sum of numbers: \" << sum << endl;\n    return 0;\n}"
    };

    const testCode = testCodes[language];
    if (testCode) {
      setCode(testCode);
      socket.emit("codeChange", { roomId, code: testCode });
    }
  };

  const downloadFile = () => {
    const element = document.createElement("a");
    const file = new Blob([code], { type: 'text/plain' });
    element.href = URL.createObjectURL(file);
    element.download = activeFile;
    document.body.appendChild(element);
    element.click();
    document.body.removeChild(element);
  };

  const downloadAllFiles = () => {
    files.forEach(file => {
      const element = document.createElement("a");
      const fileBlob = new Blob([file.content], { type: 'text/plain' });
      element.href = URL.createObjectURL(fileBlob);
      element.download = file.name;
      document.body.appendChild(element);
      element.click();
      document.body.removeChild(element);
    });
  };  

  if (!joined) {
    return (
      <div className="join-container">
        <div className="join-form">
          <div className="vscode-icon">⚡</div>
          <h1 className="portal-title">Collabarative Coding</h1>
          <p className="portal-subtitle">Professional Real-time Code Collaboration</p>
          <input type="text" placeholder="Room ID" value={roomId} onChange={(e) => setRoomId(e.target.value)} />
          <input type="text" placeholder="Your Name" value={userName} onChange={(e) => setUserName(e.target.value)} />
          <button onClick={joinRoom}>Join Coding Session</button>
        </div>
      </div>
    );
  }

  return (
    <div className="vscode-container">
      {/* Top Title Bar */}
      <div className="vscode-titlebar">
        <div className="titlebar-left">
          <span className="vscode-icon-small">⚡</span>
          <span className="titlebar-title">VS Code Collab</span>
        </div>
        <div className="titlebar-center">
          <span className="titlebar-filename">{activeFile}</span>
        </div>
        <div className="titlebar-right">
          <button className="titlebar-btn" onClick={toggleSidebar} title="Toggle Sidebar">
            {sidebarCollapsed ? '☰' : '✕'}
          </button>
        </div>
      </div>

      <div className="vscode-main">
        {/* Activity Bar */}
        <div className="activity-bar">
          <div className="activity-icon active" title="Explorer">📁</div>
          <div className="activity-icon" title="Search"></div>
          <div className="activity-icon" title="Source Control"></div>
          <div className="activity-icon" title="Run"></div>
          <div className="activity-icon" title="Extensions"></div>
        </div>

        {/* Sidebar */}
        <div className={`vscode-sidebar ${sidebarCollapsed ? 'collapsed' : ''}`}>
          <div className="sidebar-section">
            <div className="sidebar-header">
              <span className="sidebar-title">EXPLORER</span>
            </div>
            
            {/* Room Info */}
            <div className="room-info-vscode">
              <div className="info-item">
                <span className="info-label">Room:</span>
                <span className="info-value">{roomId}</span>
                <button onClick={copyRoomId} className="copy-btn-vscode" title="Copy Room ID">📋</button>
              </div>
              {copySuccess && <span className="copy-success-vscode">{copySuccess}</span>}
            </div>

            {/* Files */}
            <div className="file-tree">
              <div className="tree-header">
                <span>FILES</span>
                <div className="tree-actions">
                  <button onClick={createNewFile} title="New File">➕</button>
                  <button onClick={downloadAllFiles} title="Download All">💾</button>
                </div>
              </div>
              {files.map(file => (
                <div 
                  key={file.name} 
                  className={`tree-item ${activeFile === file.name ? 'active' : ''}`}
                  onClick={() => switchFile(file.name)}
                >
                  <span className="file-icon">📄</span>
                  <span className="file-name">{file.name}</span>
                </div>
              ))}
            </div>

            {/* Online Users */}
            <div className="users-vscode">
              <div className="tree-header">
                <span>ONLINE ({users.length})</span>
              </div>
              {users.map((user, index) => (
                <div key={index} className="user-item-vscode">
                  <span className="user-dot-vscode" style={{ backgroundColor: getUserColor(user) }}></span>
                  <span className="user-name-vscode">{user.slice(0, 12)}</span>
                </div>
              ))}
              {typing && <div className="typing-vscode">{typing}</div>}
            </div>

            {/* Settings */}
            <div className="settings-vscode">
              <div className="tree-header">
                <span>SETTINGS</span>
              </div>
              <div className="setting-item">
                <label>Language:</label>
                <select className="vscode-select" value={language} onChange={handleLanguageChange}>
                  <option value="javascript">JavaScript</option>
                  <option value="python">Python</option>
                  <option value="java">Java</option>
                  <option value="cpp">C++</option>
                </select>
              </div>
              <button className="theme-btn-vscode" onClick={toggleTheme}>
                {theme === "vs-dark" ? "☀️ Light" : "🌙 Dark"}
              </button>
              <button className="leave-btn-vscode" onClick={leaveRoom}>
                🚪 Leave Room
              </button>
            </div>
          </div>
        </div>

        {/* Editor Area */}
        <div className={`vscode-editor-area ${sidebarCollapsed ? 'full-width' : ''}`}>
          {/* Editor Tabs */}
          <div className="editor-tabs">
            {files.map(file => (
              <div 
                key={file.name}
                className={`editor-tab ${activeFile === file.name ? 'active' : ''}`}
                onClick={() => switchFile(file.name)}
              >
                <span className="tab-icon">📄</span>
                <span className="tab-name">{file.name}</span>
              </div>
            ))}
          </div>

          {/* Toolbar */}
          <div className="editor-toolbar-vscode">
            <div className="toolbar-left">
              <button className="toolbar-btn primary" onClick={runCode}>
                ▶️ Run Code
              </button>
              <button className="toolbar-btn" onClick={runTestCode}>
                🧪 Test
              </button>
            </div>
            <div className="toolbar-right">
              <button className="toolbar-btn" onClick={formatCode}>🛠️ Format</button>
              <button className="toolbar-btn" onClick={downloadFile}>💾 Save</button>
            </div>
          </div>

          {/* Monaco Editor */}
          <div className="editor-wrapper-vscode">
            <Editor
              height="70%"
              language={language}
              value={code}
              onChange={handleCodeChange}
              theme={theme}
              options={{ 
                minimap: { enabled: true },
                fontSize: 14,
                fontFamily: "'Fira Code', 'Consolas', monospace",
                automaticLayout: true,
                lineNumbers: "on",
                scrollBeyondLastLine: false,
                wordWrap: "on",
                padding: { top: 10 },
              }}
            />
          </div>

          {/* Output Panel */}
          <div className="output-panel-vscode">
            <div className="panel-header">
              <span className="panel-title">OUTPUT</span>
              <span className={`output-status ${outputStatus}`}>
                {outputStatus === "success" ? "✓" : outputStatus === "error" ? "✗" : "○"}
              </span>
            </div>
            <pre className={`output-content ${outputStatus}`}>
              {output || "Run your code to see output here..."}
            </pre>
          </div>
        </div>
      </div>

      {/* Status Bar */}
      <div className="vscode-statusbar">
        <div className="status-left">
          <span className="status-item">⚡ {roomId}</span>
          <span className="status-item">👤 {userName}</span>
          <span className="status-item">👥 {users.length} online</span>
        </div>
        <div className="status-right">
          <span className="status-item">{language.toUpperCase()}</span>
          <span className="status-item">{activeFile}</span>
        </div>
      </div>
    </div>
  );
};

export default App;
