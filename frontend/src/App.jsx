
import { useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

import {
  Shield,
  LayoutDashboard,
  Activity,
  AlertTriangle,
  Brain,
  FileText,
  Settings,
  Search,
  Bell,
  Server,
  ShieldCheck,
  Clock,
  Upload,
  Sparkles,
  RefreshCw,
  Save,
  Database,
  History,
  ChevronRight,
} from "lucide-react";

import "./App.css";

const API_URL = "http://127.0.0.1:8000";

function App() {
  const [active, setActive] = useState("Dashboard");

  // CSV upload states
  const [file, setFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [results, setResults] = useState(null);
  const [error, setError] = useState("");

  // AI investigation states
  const [investigation, setInvestigation] = useState(null);
  const [investigating, setInvestigating] = useState(false);
  const [selectedAlert, setSelectedAlert] = useState(null);

  // Analyst verification states
  const [rootCause, setRootCause] = useState("");
  const [resolution, setResolution] = useState("");
  const [analystConfirmed, setAnalystConfirmed] = useState(false);
  const [feedbackSaving, setFeedbackSaving] = useState(false);
  const [feedbackStatus, setFeedbackStatus] = useState("");
  const [savedIncident, setSavedIncident] = useState(false);

  // Incident Memory search
  const [memorySearch, setMemorySearch] = useState("");

  // Sidebar menu
  const menu = [
    { name: "Dashboard", icon: LayoutDashboard },
    { name: "Threat Alerts", icon: AlertTriangle },
    { name: "AI Investigation", icon: Brain },
    { name: "Incident Memory", icon: Activity },
    { name: "Log Analysis", icon: FileText },
    { name: "Settings", icon: Settings },
  ];

  // =====================================
  // CSV LOG UPLOAD
  // =====================================

  const handleUpload = async () => {
    if (!file) {
      setError("Please select a CSV file first.");
      return;
    }

    setUploading(true);
    setError("");
    setResults(null);
    setInvestigation(null);
    setSelectedAlert(null);
    setFeedbackStatus("");

    const formData = new FormData();
    formData.append("file", file);

    try {
      const response = await fetch(
        `${API_URL}/api/logs/upload`,
        {
          method: "POST",
          body: formData,
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.detail || "CSV upload failed");
      }

      setResults(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setUploading(false);
    }
  };

  // =====================================
  // GROQ + HINDSIGHT INVESTIGATION
  // =====================================

  const handleInvestigate = async (alert) => {
    setInvestigating(true);
    setInvestigation(null);
    setError("");
    setFeedbackStatus("");
    setSelectedAlert(alert);

    setRootCause("");
    setResolution("");
    setAnalystConfirmed(false);
    setSavedIncident(false);

    setActive("AI Investigation");

    try {
      const response = await fetch(
        `${API_URL}/api/ai/investigate`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            threat_type: alert.threat_type,
            source_ip: alert.source_ip,
            failed_attempts: alert.failed_attempts,
            severity: alert.severity,
            description: alert.description,
            time_window_minutes: alert.time_window_minutes,
            first_seen: alert.first_seen,
            last_seen: alert.last_seen,
          }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.detail || "AI investigation failed");
      }

      setInvestigation(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setInvestigating(false);
    }
  };

  // =====================================
  // ANALYST FEEDBACK - HINDSIGHT RETAIN
  // =====================================

  const handleSaveFeedback = async () => {
    if (!selectedAlert) {
      setFeedbackStatus("No incident selected.");
      return;
    }

    if (!rootCause.trim() || !resolution.trim()) {
      setFeedbackStatus(
        "Please enter both the confirmed root cause and verified resolution."
      );
      return;
    }

    if (!analystConfirmed) {
      setFeedbackStatus(
        "Please confirm that an analyst has verified this incident."
      );
      return;
    }

    setFeedbackSaving(true);
    setFeedbackStatus("");

    try {
      const response = await fetch(
        `${API_URL}/api/incidents/feedback`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            incident_id: `CS-${Date.now()}`,
            root_cause: rootCause.trim(),
            resolution: resolution.trim(),
            analyst_confirmed: true,
          }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.detail || "Unable to save incident");
      }

      setFeedbackStatus(
        "Incident successfully saved to Hindsight!"
      );

      setSavedIncident(true);
      setRootCause("");
      setResolution("");
      setAnalystConfirmed(false);

    } catch (err) {
      setFeedbackStatus(`Error: ${err.message}`);
    } finally {
      setFeedbackSaving(false);
    }
  };

  // =====================================
  // SIDEBAR NAVIGATION
  // =====================================

  const handleNavigation = (page) => {
    setActive(page);
    setError("");
  };

  // =====================================
  // MEMORY DATA
  // =====================================

  const groupedMemories =
    investigation?.grouped_memories || {};

  const memoryEntries = Object.entries(groupedMemories);

  const filteredMemories = memoryEntries.filter(
    ([incidentId, records]) => {
      const searchableText = [
        incidentId,
        ...records,
      ].join(" ").toLowerCase();

      return searchableText.includes(
        memorySearch.toLowerCase()
      );
    }
  );

  const historicalIncidentCount = memoryEntries.filter(
    ([incidentId]) => incidentId !== "GENERAL"
  ).length;

  // =====================================
  // REUSABLE ALERT LIST
  // =====================================

  const renderAlerts = () => {
    if (!results?.alerts?.length) {
      return (
        <div className="empty-note">
          <Clock size={16} />
          Upload security logs to view detected alerts.
        </div>
      );
    }

    return results.alerts.map((alert, index) => (
      <div className="alert-row" key={index}>

        <div className="alert-icon">
          <AlertTriangle />
        </div>

        <div className="alert-info">
          <h4>{alert.threat_type}</h4>

          <p>Source IP: {alert.source_ip}</p>

          <p>
            Failed attempts: {alert.failed_attempts}
          </p>

          <p>{alert.description}</p>

          <p>
            Recommendation: {alert.recommendation}
          </p>
        </div>

        <span
          className={`severity ${
            alert.severity === "HIGH" ? "high" : "medium"
          }`}
        >
          {alert.severity}
        </span>

        <button
          className="primary-button investigate-button"
          disabled={investigating}
          onClick={() => handleInvestigate(alert)}
        >
          <Brain size={15} />

          {investigating && selectedAlert === alert
            ? "Investigating..."
            : "Investigate"}
        </button>

      </div>
    ));
  };

  // =====================================
  // REUSABLE GROUPED MEMORY DISPLAY
  // =====================================

  const renderMemoryCards = (entries) => {
    if (!entries.length) {
      return (
        <div className="empty-note">
          <Database size={17} />
          No matching historical memories found.
        </div>
      );
    }

    return entries.map(([incidentId, records]) => (
      <div
        className="memory-incident-card"
        key={incidentId}
      >

        <div className="memory-incident-header">

          <div>
            <span className="memory-label">
              {incidentId === "GENERAL"
                ? "GENERAL GUIDANCE"
                : "HISTORICAL INCIDENT"}
            </span>

            <h4>
              {incidentId === "GENERAL"
                ? "Investigation Knowledge"
                : incidentId}
            </h4>
          </div>

          <Brain size={20} />

        </div>

        {records.map((record, index) => (
          <div
            className="memory-record"
            key={`${incidentId}-${index}`}
          >
            {record}
          </div>
        ))}

      </div>
    ));
  };

  // =====================================
  // MAIN UI
  // =====================================

  return (
    <div className="app">

      {/* SIDEBAR */}

      <aside className="sidebar">

        <div className="brand">

          <div className="brand-icon">
            <Shield size={25} />
          </div>

          <div>
            <h2>CyberSentinel</h2>
            <span>AI SECURITY PLATFORM</span>
          </div>

        </div>

        <p className="menu-title">MAIN MENU</p>

        {menu.map((item) => {
          const Icon = item.icon;

          return (
            <button
              key={item.name}
              className={`nav-item ${
                active === item.name ? "selected" : ""
              }`}
              onClick={() => handleNavigation(item.name)}
            >
              <Icon size={19} />
              {item.name}
            </button>
          );
        })}

        <div className="sidebar-bottom">
          <div className="online-dot"></div>
          <span>AI Engine Online</span>
        </div>

      </aside>

      {/* MAIN CONTENT */}

      <main className="main">

        {/* HEADER */}

        <header className="topbar">

          <div>
            <h2>{active}</h2>

            <p>
              Security Operations Center / {active}
            </p>
          </div>

          <div className="top-actions">

            <button className="icon-button">
              <Search />
            </button>

            <button className="icon-button">
              <Bell />
            </button>

            <div className="profile">CS</div>

          </div>

        </header>

        {/* DASHBOARD INTRO */}

        {active === "Dashboard" && (
          <>

            <section className="welcome">

              <div>
                <p className="eyebrow">
                  AI-POWERED SECURITY OPERATIONS
                </p>

                <h1>Security Overview</h1>

                <p>
                  Monitor threats, investigate incidents and
                  learn from historical security intelligence.
                </p>
              </div>

              <div className="status-pill">
                <span></span>
                SYSTEM OPERATIONAL
              </div>

            </section>

            {/* CSV LOG UPLOAD */}

            <section className="panel upload-panel">

              <div className="panel-heading">

                <div>
                  <h3>Security Log Analysis</h3>
                  <p>
                    Upload CSV security logs to detect potential threats.
                  </p>
                </div>

                <Upload size={25} />

              </div>

              <input
                type="file"
                accept=".csv"
                onChange={(e) => {
                  setFile(e.target.files?.[0] || null);
                  setError("");
                  setResults(null);
                  setInvestigation(null);
                  setSelectedAlert(null);
                  setFeedbackStatus("");
                }}
              />

              {file && (
                <p className="selected-file">
                  Selected file: {file.name}
                </p>
              )}

              <button
                className="primary-button upload-button"
                onClick={handleUpload}
                disabled={uploading}
              >
                {uploading ? (
                  <>
                    <RefreshCw size={16} />
                    Analyzing Logs...
                  </>
                ) : (
                  <>
                    <Upload size={16} />
                    Upload & Analyze Logs
                  </>
                )}
              </button>

              {error && (
                <p className="error-message">{error}</p>
              )}

              {/* CSV RESULTS */}

              {results && (
                <div className="upload-results">

                  <h3>Analysis Results</h3>

                  <div className="result-summary">

                    <div>
                      <span>Total Logs</span>
                      <strong>{results.total_logs}</strong>
                    </div>

                    <div>
                      <span>Total Alerts</span>
                      <strong>{results.total_alerts}</strong>
                    </div>

                  </div>

                  {results.alerts.length === 0 ? (
                    <p>No threats detected in uploaded logs.</p>
                  ) : (
                    renderAlerts()
                  )}

                </div>
              )}

            </section>

            {/* DASHBOARD STATISTICS */}

            <section className="stats">

              <Stat
                icon={AlertTriangle}
                label="Total Alerts"
                value={
                  results ? results.total_alerts : "—"
                }
                color="orange"
              />

              <Stat
                icon={ShieldCheck}
                label="Critical Threats"
                value={
                  results
                    ? results.alerts.filter(
                        (a) => a.severity === "HIGH"
                      ).length
                    : "—"
                }
                color="red"
              />

              <Stat
                icon={Brain}
                label="Memory Incidents"
                value={
                  investigation
                    ? historicalIncidentCount
                    : "—"
                }
                color="purple"
              />

              <Stat
                icon={Server}
                label="System Status"
                value="Online"
                color="green"
              />

            </section>

            {/* RECENT ALERTS AND MEMORY STATUS */}

            <section className="content-grid">

              <div className="panel">

                <div className="panel-heading">

                  <div>
                    <h3>Recent Security Alerts</h3>
                    <p>Detected security events</p>
                  </div>

                  <span className="live-label">LIVE</span>

                </div>

                {results?.alerts?.length > 0 ? (
                  results.alerts.map((alert, index) => (
                    <div className="alert-row" key={index}>

                      <div className="alert-icon">
                        <AlertTriangle />
                      </div>

                      <div className="alert-info">
                        <h4>{alert.threat_type}</h4>

                        <p>
                          {alert.source_ip} ·{" "}
                          {alert.failed_attempts} failed attempts
                        </p>
                      </div>

                      <span
                        className={`severity ${
                          alert.severity === "HIGH"
                            ? "high"
                            : "medium"
                        }`}
                      >
                        {alert.severity}
                      </span>

                    </div>
                  ))
                ) : (
                  <div className="empty-note">
                    <Clock size={16} />
                    No alerts available yet.
                  </div>
                )}

              </div>

              <div className="panel memory-panel">

                <div className="memory-symbol">
                  <Brain size={28} />
                </div>

                <h3>Hindsight AI Memory</h3>

                <p>
                  CyberSentinel remembers analyst-confirmed
                  incidents and recalls previous investigation
                  knowledge.
                </p>

                <div className="memory-metric">

                  <span>Retrieved incidents</span>

                  <strong>
                    {investigation
                      ? historicalIncidentCount
                      : "—"}
                  </strong>

                </div>

                <div className="memory-status">
                  <span></span>
                  Memory engine connected
                </div>

                <button
                  className="primary-button"
                  onClick={() => setActive("Incident Memory")}
                >
                  View Incident Memory
                  <ChevronRight size={16} />
                </button>

              </div>

            </section>

          </>
        )}

        {/* THREAT ALERTS PAGE */}

        {active === "Threat Alerts" && (
          <section className="panel">

            <div className="panel-heading">
              <div>
                <h3>Threat Alerts</h3>
                <p>Review and investigate detected security events.</p>
              </div>

              <AlertTriangle size={25} />
            </div>

            {renderAlerts()}

          </section>
        )}

        {/* AI INVESTIGATION PAGE */}

        {active === "AI Investigation" && (

          <section className="panel investigation-panel">

            <div className="panel-heading">

              <div>
                <h3>AI Investigation Assistant</h3>
                <p>
                  Groq AI + Hindsight historical memory
                </p>
              </div>

              <Brain size={27} />

            </div>

            {error && (
              <p className="error-message">{error}</p>
            )}

            {investigating && (
              <div className="loading-message">

                <RefreshCw size={20} />

                <p>
                  Investigating alert and retrieving historical memories...
                </p>

              </div>
            )}

            {!investigating && !investigation && (
              <p>
                Select an alert from Threat Alerts or Dashboard
                and click Investigate to generate a report.
              </p>
            )}

            {investigation && (
              <>

                {/* MEMORY STATUS */}

                <div className="memory-status">

                  <span></span>

                  {investigation.memory_used
                    ? "Historical memory successfully recalled"
                    : "No historical memory recalled"}

                </div>

                {/* AI REPORT */}

                <div className="investigation-report">

                  <h4 className="report-title">
                    <Sparkles size={17} />
                    AI Investigation Findings
                  </h4>

                  <div className="markdown-report">
                    <ReactMarkdown remarkPlugins={[remarkGfm]}>
                      {(investigation.investigation || "")
                        .replace(/\\\|/g, "|")
                        .replace(/\\<br\s*\/?>/gi, "\n")}
                    </ReactMarkdown>
                  </div>

                </div>

                {/* GROUPED HINDSIGHT MEMORIES */}

                <div className="historical-memory">

                  <h4 className="section-heading">
                    <Brain size={17} />
                    Recalled Historical Incidents
                  </h4>

                  {renderMemoryCards(memoryEntries)}

                </div>

                <div className="memory-status">
                  <ShieldCheck size={17} />
                  Historical information is guidance, not proof
                  of the current incident.
                </div>

                {/* ANALYST VERIFICATION */}

                <div className="analyst-panel">

                  <div className="panel-heading">

                    <div>
                      <h3>Analyst Verification</h3>
                      <p>
                        Verify the findings before saving them to Hindsight.
                      </p>
                    </div>

                    <ShieldCheck size={25} />

                  </div>

                  {savedIncident ? (

                    <div className="feedback-success">
                      <ShieldCheck size={22} />

                      <div>
                        <strong>Incident saved successfully!</strong>
                        <p>
                          Analyst-confirmed knowledge was submitted to Hindsight.
                        </p>
                      </div>
                    </div>

                  ) : (

                    <>

                      <label htmlFor="rootCause">
                        Confirmed Root Cause
                      </label>

                      <textarea
                        id="rootCause"
                        value={rootCause}
                        onChange={(e) =>
                          setRootCause(e.target.value)
                        }
                        placeholder="Enter the root cause verified by the analyst..."
                        rows={4}
                      />

                      <label htmlFor="resolution">
                        Verified Resolution
                      </label>

                      <textarea
                        id="resolution"
                        value={resolution}
                        onChange={(e) =>
                          setResolution(e.target.value)
                        }
                        placeholder="Describe the resolution actually performed and verified..."
                        rows={4}
                      />

                      <label className="confirmation-label">

                        <input
                          type="checkbox"
                          checked={analystConfirmed}
                          onChange={(e) =>
                            setAnalystConfirmed(e.target.checked)
                          }
                        />

                        <span>
                          I confirm that these findings and resolution
                          have been verified by a human analyst.
                        </span>

                      </label>

                      <button
                        className="primary-button save-feedback-button"
                        onClick={handleSaveFeedback}
                        disabled={
                          feedbackSaving ||
                          !analystConfirmed ||
                          !rootCause.trim() ||
                          !resolution.trim()
                        }
                      >

                        {feedbackSaving ? (
                          <>
                            <RefreshCw size={16} />
                            Saving to Hindsight...
                          </>
                        ) : (
                          <>
                            <Save size={16} />
                            Confirm & Save to Hindsight
                          </>
                        )}

                      </button>

                    </>

                  )}

                  {feedbackStatus && !savedIncident && (
                    <p className="feedback-status">
                      {feedbackStatus}
                    </p>
                  )}

                </div>

              </>
            )}

          </section>
        )}

        {/* INCIDENT MEMORY PAGE */}

        {active === "Incident Memory" && (

          <section className="panel historical-memory-page">

            <div className="panel-heading">

              <div>
                <h3>Incident Memory</h3>
                <p>
                  Historical incident knowledge retrieved from Hindsight.
                </p>
              </div>

              <Database size={26} />

            </div>

            <div className="memory-overview">

              <div className="memory-overview-card">
                <Brain size={23} />
                <div>
                  <span>Retrieved incidents</span>
                  <strong>{historicalIncidentCount}</strong>
                </div>
              </div>

              <div className="memory-overview-card">
                <History size={23} />
                <div>
                  <span>Memory records</span>
                  <strong>
                    {investigation?.recalled_memories?.length ?? 0}
                  </strong>
                </div>
              </div>

            </div>

            <div className="memory-search">

              <Search size={18} />

              <input
                type="text"
                value={memorySearch}
                onChange={(e) => setMemorySearch(e.target.value)}
                placeholder="Search incident ID, IP address or memory..."
              />

            </div>

            {!investigation ? (

              <div className="empty-note">
                <Brain size={18} />
                No memory results available yet. Investigate an alert
                to retrieve historical Hindsight memories.
              </div>

            ) : (

              <>
                <div className="section-heading">
                  <Brain size={17} />
                  Historical Knowledge
                </div>

                {renderMemoryCards(filteredMemories)}

                <p className="memory-disclaimer">
                  These are retrieved historical memories from Hindsight.
                  They provide context for analysts and are not proof
                  of a current security incident.
                </p>
              </>

            )}

          </section>
        )}

        {/* LOG ANALYSIS PAGE */}

        {active === "Log Analysis" && (

          <section className="panel">

            <div className="panel-heading">
              <div>
                <h3>Log Analysis</h3>
                <p>
                  Upload and analyze CSV security logs.
                </p>
              </div>

              <FileText size={25} />
            </div>

            <p>
              Use the Dashboard to upload your CSV file and
              view the detection results.
            </p>

            <button
              className="primary-button"
              onClick={() => setActive("Dashboard")}
            >
              Go to Dashboard
              <ChevronRight size={16} />
            </button>

          </section>
        )}

        {/* SETTINGS PAGE */}

        {active === "Settings" && (

          <section className="panel">

            <div className="panel-heading">
              <div>
                <h3>System Settings</h3>
                <p>CyberSentinel AI configuration overview.</p>
              </div>

              <Settings size={25} />
            </div>

            <div className="settings-item">
              <span>AI Investigation Engine</span>
              <strong>Groq</strong>
            </div>

            <div className="settings-item">
              <span>Historical Memory Engine</span>
              <strong>Hindsight</strong>
            </div>

            <div className="settings-item">
              <span>Detection Engine</span>
              <strong>Python</strong>
            </div>

            <div className="settings-item">
              <span>Backend API</span>
              <strong>FastAPI</strong>
            </div>

            <div className="settings-item">
              <span>Frontend</span>
              <strong>React + Vite</strong>
            </div>

            <div className="memory-status">
              <span></span>
              Application configuration overview
            </div>

          </section>
        )}

        {/* FOOTER */}

        <footer>
          CyberSentinel AI · Memory-Powered SOC Incident Response Agent
        </footer>

      </main>

    </div>
  );
}

// =====================================
// REUSABLE STAT CARD
// =====================================

function Stat({ icon: Icon, label, value, color }) {
  return (
    <div className="stat-card">

      <div className={`stat-icon ${color}`}>
        <Icon size={22} />
      </div>

      <div>
        <p>{label}</p>
        <h2>{value}</h2>
      </div>

    </div>
  );
}

export default App;
