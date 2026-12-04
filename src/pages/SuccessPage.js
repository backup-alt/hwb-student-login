import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import "./SuccessPage.css";

const API_URL = process.env.REACT_APP_API_URL || "https://hwb-production-75a780dc.up.railway.app";

function SuccessPage() {
  const [student, setStudent] = useState(null);
  const [pairingCode, setPairingCode] = useState("");
  const [pairingLink, setPairingLink] = useState("");
  const [pairingQr, setPairingQr] = useState("");
  const [pairingCreatedAt, setPairingCreatedAt] = useState(0);
  const [error, setError] = useState("");
  const navigate = useNavigate();

  useEffect(() => {
    let active = true;
    const token = localStorage.getItem("hits_token");
    if (!token) { navigate("/", { replace: true }); return undefined; }
    const headers = { Authorization: `Bearer ${token}` };
    const refresh = async (includePairing = false) => {
      try {
        const { data } = await axios.get(`${API_URL}/api/student-auth/me`, { headers });
        if (!active) return;
        setStudent(data.student);
        localStorage.setItem("hits_student", JSON.stringify(data.student));
        if (data.student.whatsappVerified) {
          setPairingCode("");
          setPairingLink("");
          setPairingQr("");
        }
        if (includePairing && !data.student.whatsappVerified) {
          const pairing = await axios.post(`${API_URL}/api/student-auth/link-code`, {}, { headers });
          if (active) {
            setPairingCode(pairing.data.code || "");
            setPairingLink(pairing.data.chatUrl || "");
            setPairingQr(pairing.data.qrDataUrl || "");
            setPairingCreatedAt(Date.now());
          }
        }
      } catch (err) {
        if (!active) return;
        if (err.response?.status === 401) {
          localStorage.removeItem("hits_token");
          localStorage.removeItem("hits_student");
          navigate("/", { replace: true });
        } else setError("Could not load your profile. Please refresh the page.");
      }
    };
    refresh(true);
    const onFocus = () => refresh(false);
    window.addEventListener("focus", onFocus);
    return () => { active = false; window.removeEventListener("focus", onFocus); };
  }, [navigate]);

  if (!student) return <main className="success-screen"><p>{error || "Loading your profile…"}</p></main>;
  const refreshPairing = async () => {
    try {
      const { data } = await axios.post(`${API_URL}/api/student-auth/link-code`, {}, {
        headers: { Authorization: `Bearer ${localStorage.getItem("hits_token")}` },
      });
      if (data.linked) {
        setPairingCode("");
        setPairingLink("");
        setPairingQr("");
        setStudent((current) => current ? { ...current, whatsappVerified: true } : current);
        return data;
      }
      setPairingCode(data.code || "");
      setPairingLink(data.chatUrl || "");
      setPairingQr(data.qrDataUrl || "");
      setPairingCreatedAt(Date.now());
      return data;
    } catch (_) {
      setError("Could not prepare WhatsApp pairing. Please try again.");
      return null;
    }
  };

  return (
    <main className="success-screen">
      <section className="success-card" aria-labelledby="success-heading">
        <p className="success-eyebrow">HITS STUDENT ACCESS</p>
        <h1 id="success-heading">{student.role === "parent" ? "Parent access" : "Student profile"}</h1>
        {error && <p className="success-warning" role="alert">{error}</p>}
        <div className="success-student">
          <span className="success-avatar" aria-hidden="true">{student.name?.charAt(0).toUpperCase() || "S"}</span>
          <div><strong>{student.name || "Student"}</strong><span>{student.rollNo}</span></div>
        </div>
        <dl className="success-details">
          {student.role === "parent" && <div><dt>Parent</dt><dd>{student.parentName}</dd></div>}
          <div><dt>Semester</dt><dd>{student.semester || "—"}</dd></div>
          <div><dt>Year</dt><dd>{student.year ?? "—"}</dd></div>
          <div><dt>Section</dt><dd>{student.section || "—"}</dd></div>
          <div><dt>Department</dt><dd>{student.department}</dd></div>
          <div><dt>Email</dt><dd>{student.email}</dd></div>
          <div><dt>{student.role === "parent" ? "Parent mobile" : "Mobile"}</dt><dd>{student.phone}</dd></div>
        </dl>
        {!student.whatsappVerified && <section className="success-pairing" aria-labelledby="pairing-heading">
          <h2 id="pairing-heading">Connect WhatsApp</h2>
          <p>Scan this QR code with the phone you’ll use for WhatsApp. It opens a chat with your pairing message ready to send.</p>
          {pairingQr
            ? <img className="success-pairing-qr" src={pairingQr} alt="QR code to open the HITS WhatsApp bot with your pairing message" />
            : <p className="success-pairing-loading">Preparing your QR code…</p>}
          <p className="success-pairing-expiry">This QR code expires in 10 minutes. If it expires, refresh it to get a new one.</p>
          <button className="success-refresh-qr" type="button" onClick={refreshPairing}>Refresh QR code</button>
        </section>}
        {student.whatsappVerified && <p className="success-paired" role="status">WhatsApp is connected to your student account.</p>}
        {!student.whatsappVerified && <a className="success-primary" href={pairingLink || undefined} aria-disabled={!pairingLink}
          onClick={async (event) => {
            if (!pairingCode || !pairingLink) { event.preventDefault(); return; }
            if (Date.now() - pairingCreatedAt < 8 * 60 * 1000) return;
            event.preventDefault();
            const data = await refreshPairing();
            if (data?.chatUrl) window.location.href = data.chatUrl;
          }}>
          Open WhatsApp
        </a>}
      </section>
    </main>
  );
}

export default SuccessPage;
