import { useEffect, useMemo, useState } from "react";
import { supabase, supabaseReady } from "./lib/supabase";
import { api } from "./lib/api";
import { Wrench, Zap, Droplet, Snowflake, WashingMachine, Menu, X, ArrowRight, CalendarDays, MapPin, Phone, LogOut, UserRound, LayoutDashboard, ShieldCheck, Clock3, CheckCircle2, AlertCircle, Plus, RefreshCw } from "lucide-react";

const icons = { droplet: Droplet, zap: Zap, snowflake: Snowflake, "washing-machine": WashingMachine, wrench: Wrench };
const initialForm = { service_id: "", address: "", phone: "", preferred_date: "", preferred_time: "", description: "" };
const dateToday = new Date().toLocaleDateString("en-CA");

function App() {
  const [session, setSession] = useState(null);
  const [profile, setProfile] = useState(null);
  const [services, setServices] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [users, setUsers] = useState([]);
  const [summary, setSummary] = useState(null);
  const [view, setView] = useState("home");
  const [authMode, setAuthMode] = useState("login");
  const [authForm, setAuthForm] = useState({ full_name: "", phone: "", email: "", password: "" });
  const [bookingForm, setBookingForm] = useState(initialForm);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState("");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data: listener } = supabase.auth.onAuthStateChange((_event, next) => setSession(next));
    return () => listener.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    loadServices();
  }, []);

  useEffect(() => {
    if (session?.user) loadProfile(session.user.id);
    else { setProfile(null); setBookings([]); setUsers([]); setSummary(null); }
  }, [session]);

  useEffect(() => {
    if (profile) refreshDashboard();
  }, [profile]);

  async function loadServices() {
    try { const result = await api("services"); setServices(result.services || []); }
    catch (e) { setError(e.message); }
  }

  async function loadProfile(id) {
    try {
      const { data, error: profileError } = await supabase.from("profiles").select("id,full_name,phone,role").eq("id", id).single();
      if (profileError) throw profileError;
      setProfile(data);
      setBookingForm(f => ({ ...f, phone: data.phone || "" }));
    } catch (e) { setError("Your account profile could not be loaded. Check that the Supabase schema has been installed."); }
  }

  async function refreshDashboard() {
    setLoading(true);
    try {
      const result = await api("bookings");
      setBookings(result.bookings || []);
      if (profile?.role === "admin") {
        const [u, s] = await Promise.all([api("admin/users"), api("admin/summary")]);
        setUsers(u.users || []); setSummary(s);
      }
    } catch (e) { setError(e.message); }
    finally { setLoading(false); }
  }

  function flash(message) { setNotice(message); setError(""); window.setTimeout(() => setNotice(""), 4500); }
  function fail(message) { setError(message); setNotice(""); }

  async function submitAuth(e) {
    e.preventDefault(); setBusy("auth"); setError(""); setNotice("");
    try {
      if (authMode === "signup") {
        const { data, error: signError } = await supabase.auth.signUp({
          email: authForm.email.trim(), password: authForm.password,
          options: { data: { full_name: authForm.full_name.trim(), phone: authForm.phone.trim() } }
        });
        if (signError) throw signError;
        if (!data.session) flash("Account created. Check your email to confirm your address, then sign in.");
        else flash("Welcome to Fix Now! Your account is ready.");
      } else {
        const { error: signError } = await supabase.auth.signInWithPassword({ email: authForm.email.trim(), password: authForm.password });
        if (signError) throw signError;
        setView("dashboard"); flash("Welcome back!");
      }
    } catch (e) { fail(e.message); }
    finally { setBusy(""); }
  }

  async function signOut() {
    await supabase.auth.signOut(); setView("home"); setProfile(null); flash("You have signed out.");
  }

  async function submitBooking(e) {
    e.preventDefault(); setBusy("booking"); setError(""); setNotice("");
    try {
      await api("bookings", { method: "POST", body: bookingForm });
      setBookingForm({ ...initialForm, phone: profile?.phone || "" });
      await refreshDashboard(); setView("dashboard"); flash("Your booking request has been submitted.");
    } catch (e) { fail(e.message); }
    finally { setBusy(""); }
  }

  async function changeStatus(id, status) {
    setBusy(id); setError("");
    try { await api(`bookings/${id}`, { method: "PATCH", body: { status } }); await refreshDashboard(); flash("Booking updated successfully."); }
    catch (e) { fail(e.message); }
    finally { setBusy(""); }
  }

  async function changeRole(id, role) {
    setBusy(id); setError("");
    try { await api(`admin/users/${id}/role`, { method: "PATCH", body: { role } }); await refreshDashboard(); flash("User role updated."); }
    catch (e) { fail(e.message); }
    finally { setBusy(""); }
  }

  const isAdmin = profile?.role === "admin";
  const isProvider = profile?.role === "provider";
  const title = useMemo(() => ({ home: "Home", book: "Book a service", dashboard: "My dashboard", admin: "Admin dashboard" }[view] || "Fix Now"), [view]);

  function go(next) { setView(next); setMobileOpen(false); setError(""); window.scrollTo({ top: 0, behavior: "smooth" }); }

  return <div className="app-shell">
    <header className="site-header">
      <a className="brand" href="#home" onClick={e => { e.preventDefault(); go("home"); }}><span className="brand-icon"><Wrench size={19}/></span><span>FIX <b>NOW</b></span></a>
      <nav className={mobileOpen ? "nav-links open" : "nav-links"}>
        <button onClick={() => go("home")} className={view === "home" ? "nav-active" : ""}>Home</button>
        <button onClick={() => { go("home"); document.getElementById("services")?.scrollIntoView({ behavior: "smooth" }); }}>Services</button>
        {session && <button onClick={() => go("dashboard")}>My bookings</button>}
        {isAdmin && <button onClick={() => go("admin")}>Admin</button>}
      </nav>
      <div className="header-actions">
        {session ? <><span className="welcome-user"><UserRound size={15}/>{profile?.full_name || session.user.email}</span><button className="button button-light button-small" onClick={signOut}><LogOut size={15}/> Sign out</button></> :
          <><button className="button button-light button-small" onClick={() => { setAuthMode("login"); go("auth"); }}>Log in</button><button className="button button-primary button-small" onClick={() => { setAuthMode("signup"); go("auth"); }}>Get started</button></>}
      </div>
      <button className="mobile-toggle" onClick={() => setMobileOpen(!mobileOpen)} aria-label="Toggle menu">{mobileOpen ? <X/> : <Menu/>}</button>
    </header>

    {(notice || error) && <div className={error ? "alert alert-error" : "alert alert-success"}><span>{error ? <AlertCircle size={17}/> : <CheckCircle2 size={17}/>}</span>{error || notice}<button onClick={() => { setError(""); setNotice(""); }}><X size={16}/></button></div>}

    {view === "home" && <main>
      <section className="hero">
        <div className="hero-copy">
          <div className="eyebrow"><span/> HOME REPAIR, MADE SIMPLE</div>
          <h1>Home problems?<br/><em>Fixed. Fast.</em></h1>
          <p>Book trusted professionals for your home repairs. From a leaking tap to an AC that needs attention, Fix Now makes it easy.</p>
          <div className="hero-buttons"><button className="button button-primary button-large" onClick={() => session ? (isProvider ? go("dashboard") : go("book")) : (setAuthMode("signup"), go("auth"))}>Book a service <ArrowRight size={17}/></button><button className="button button-outline button-large" onClick={() => document.getElementById("services")?.scrollIntoView({ behavior: "smooth" })}>Explore services</button></div>
          <div className="trust-points"><span><CheckCircle2 size={16}/> Easy booking</span><span><CheckCircle2 size={16}/> Skilled providers</span><span><CheckCircle2 size={16}/> Clear updates</span></div>
        </div>
        <div className="hero-visual"><div className="hero-orbit"/><div className="hero-house"><div className="roof"/><div className="house-body"><div className="house-window"/><div className="house-door"/></div></div><div className="float-card float-top"><Wrench/> <span>Home repairs</span></div><div className="float-card float-side"><Zap/> <span>Fast service</span></div><div className="float-note"><b>One place.</b><br/>All your home services.</div></div>
      </section>
      <section className="section services-section" id="services">
        <div className="section-heading"><div><div className="eyebrow">WHAT WE CAN FIX</div><h2>Services made simple.</h2></div><p>Choose the service you need. We'll help you connect with the right professional.</p></div>
        <div className="service-grid">{services.map(service => { const Icon = icons[service.icon] || Wrench; return <article className="service-card" key={service.id}><div className="service-icon"><Icon size={25}/></div><h3>{service.name}</h3><p>{service.description}</p><button onClick={() => { setBookingForm(f => ({ ...f, service_id: service.id })); session ? (isProvider ? go("dashboard") : go("book")) : (setAuthMode("signup"), go("auth")); }}>Book this service <ArrowRight size={15}/></button></article>; })}</div>
        {!services.length && <div className="setup-hint">Connect your Supabase project and run the database script to load services.</div>}
      </section>
      <section className="how-section"><div className="eyebrow">HOW IT WORKS</div><h2>Three steps to a fixed home.</h2><div className="steps-grid"><div><span>01</span><h3>Choose a service</h3><p>Tell us what needs fixing and where.</p></div><div><span>02</span><h3>Book your visit</h3><p>Select a date and a time that suits you.</p></div><div><span>03</span><h3>Track your request</h3><p>Follow your booking status from your dashboard.</p></div></div></section>
      <section className="cta-section"><div><div className="eyebrow">READY WHEN YOU ARE</div><h2>Let's get your home back in shape.</h2><p>Book your first service request in just a few minutes.</p></div><button className="button button-white button-large" onClick={() => session ? (isProvider ? go("dashboard") : go("book")) : (setAuthMode("signup"), go("auth"))}>Get started <ArrowRight size={17}/></button></section>
    </main>}

    {view === "auth" && <main className="auth-page"><div className="auth-aside"><div className="eyebrow">WELCOME TO FIX NOW</div><h1>Your home,<br/><em>in good hands.</em></h1><p>Reliable home maintenance starts with one simple booking.</p><div className="auth-perk"><ShieldCheck/> Secure accounts and booking updates</div><div className="auth-perk"><Clock3/> Convenient appointment requests</div></div><form className="auth-card" onSubmit={submitAuth}><div className="eyebrow">{authMode === "login" ? "WELCOME BACK" : "JOIN FIX NOW"}</div><h2>{authMode === "login" ? "Log in to your account" : "Create your account"}</h2><p>{authMode === "login" ? "Enter your details to continue." : "Create an account to book and track services."}</p>
      {authMode === "signup" && <><label>Full name<input required maxLength="100" value={authForm.full_name} onChange={e => setAuthForm({ ...authForm, full_name: e.target.value })} placeholder="Your full name"/></label><label>Phone number<input required maxLength="30" value={authForm.phone} onChange={e => setAuthForm({ ...authForm, phone: e.target.value })} placeholder="01XXXXXXXXX"/></label></>}
      <label>Email address<input required type="email" value={authForm.email} onChange={e => setAuthForm({ ...authForm, email: e.target.value })} placeholder="you@example.com"/></label><label>Password<input required minLength="8" type="password" value={authForm.password} onChange={e => setAuthForm({ ...authForm, password: e.target.value })} placeholder="At least 8 characters"/></label>
      <button className="button button-primary button-full" disabled={busy === "auth"}>{busy === "auth" ? "Please wait..." : authMode === "login" ? "Log in" : "Create account"} <ArrowRight size={16}/></button>
      <div className="auth-switch">{authMode === "login" ? "New to Fix Now?" : "Already have an account?"} <button type="button" onClick={() => setAuthMode(authMode === "login" ? "signup" : "login")}>{authMode === "login" ? "Create an account" : "Log in"}</button></div>
    </form></main>}

    {view === "book" && <main className="inner-page"><div className="page-heading"><div className="eyebrow">GET IT SORTED</div><h1>Book your service</h1><p>Share a few details about the job and your preferred appointment.</p></div><form className="booking-card" onSubmit={submitBooking}><div className="card-title"><div><h2>New booking request</h2><p>Fields marked with * are required.</p></div><CalendarDays/></div><div className="form-grid"><label>Service *<select required value={bookingForm.service_id} onChange={e => setBookingForm({ ...bookingForm, service_id: e.target.value })}><option value="">Choose a service</option>{services.map(s => <option value={s.id} key={s.id}>{s.name}</option>)}</select></label><label>Phone number *<input required maxLength="30" value={bookingForm.phone} onChange={e => setBookingForm({ ...bookingForm, phone: e.target.value })} placeholder="01XXXXXXXXX"/></label><label className="field-wide">Service address *<input required maxLength="300" value={bookingForm.address} onChange={e => setBookingForm({ ...bookingForm, address: e.target.value })} placeholder="Building, street, area, city"/></label><label>Preferred date *<input required type="date" min={dateToday} value={bookingForm.preferred_date} onChange={e => setBookingForm({ ...bookingForm, preferred_date: e.target.value })}/></label><label>Preferred time *<select required value={bookingForm.preferred_time} onChange={e => setBookingForm({ ...bookingForm, preferred_time: e.target.value })}><option value="">Choose a time</option><option>09:00 AM - 12:00 PM</option><option>12:00 PM - 03:00 PM</option><option>03:00 PM - 06:00 PM</option><option>06:00 PM - 09:00 PM</option></select></label><label className="field-wide">Describe the problem<textarea rows="4" maxLength="1500" value={bookingForm.description} onChange={e => setBookingForm({ ...bookingForm, description: e.target.value })} placeholder="Tell us what needs to be fixed..."/></label></div><div className="form-footer"><button type="button" className="button button-light" onClick={() => go("dashboard")}>Cancel</button><button className="button button-primary" disabled={busy === "booking"}>{busy === "booking" ? "Submitting..." : "Submit booking request"} <ArrowRight size={16}/></button></div></form></main>}

    {view === "dashboard" && <main className="inner-page"><div className="page-heading page-heading-row"><div><div className="eyebrow">{isProvider ? "PROVIDER WORKSPACE" : isAdmin ? "ADMIN WORKSPACE" : "YOUR REQUESTS"}</div><h1>{isProvider ? "Provider dashboard" : "My dashboard"}</h1><p>Welcome{profile?.full_name ? `, ${profile.full_name}` : ""}. Manage your Fix Now activity here.</p></div>{!isProvider && <button className="button button-primary" onClick={() => go("book")}><Plus size={17}/> New booking</button>}</div>
      <div className="dashboard-summary"><div><span>My bookings</span><b>{bookings.length}</b></div><div><span>Pending</span><b>{bookings.filter(b => b.status === "pending").length}</b></div><div><span>Completed</span><b>{bookings.filter(b => b.status === "completed").length}</b></div></div>
      <div className="list-heading"><h2>{isProvider ? "Assigned jobs" : "Booking history"}</h2><button className="icon-button" onClick={refreshDashboard} aria-label="Refresh"><RefreshCw size={17}/></button></div>
      <BookingList bookings={bookings} role={profile?.role} busy={busy} onStatus={changeStatus} loading={loading}/>
    </main>}

    {view === "admin" && isAdmin && <main className="inner-page"><div className="page-heading"><div className="eyebrow">SYSTEM MANAGEMENT</div><h1>Admin dashboard</h1><p>Manage accounts and monitor service requests.</p></div>
      <div className="admin-stats">{[[ "Users", summary?.users ?? 0, UserRound ],["Bookings", summary?.bookings ?? 0, CalendarDays],["Pending", summary?.pending ?? 0, Clock3],["Completed", summary?.completed ?? 0, CheckCircle2]].map(([label,value,Icon]) => <div className="admin-stat" key={label}><Icon/><span>{label}</span><b>{value}</b></div>)}</div>
      <div className="list-heading"><h2>Platform users</h2><button className="icon-button" onClick={refreshDashboard}><RefreshCw size={17}/></button></div>
      <div className="table-wrap"><table><thead><tr><th>Name</th><th>Phone</th><th>Role</th><th>Change role</th></tr></thead><tbody>{users.map(u => <tr key={u.id}><td>{u.full_name || "—"}</td><td>{u.phone || "—"}</td><td><span className={`role-pill ${u.role}`}>{u.role}</span></td><td><select value={u.role} disabled={busy === u.id || u.id === profile.id} onChange={e => changeRole(u.id, e.target.value)}><option value="customer">Customer</option><option value="provider">Provider</option><option value="admin">Admin</option></select></td></tr>)}</tbody></table>{!users.length && <div className="empty-state">No users found.</div>}</div>
      <div className="list-heading"><h2>All bookings</h2></div><BookingList bookings={bookings} role="admin" busy={busy} onStatus={changeStatus} loading={loading}/>
    </main>}

    <footer className="site-footer"><div className="footer-brand"><span className="brand-icon"><Wrench size={18}/></span><span>FIX <b>NOW</b></span></div><p>Making home maintenance easier, one booking at a time.</p><span>© {new Date().getFullYear()} Fix Now</span></footer>
    {!supabaseReady && <div className="config-banner"><AlertCircle size={16}/> Setup required: add your Supabase URL and anon key to the environment variables, then run <code>supabase/schema.sql</code>.</div>}
  </div>;
}

function BookingList({ bookings, role, busy, onStatus, loading }) {
  if (loading && !bookings.length) return <div className="empty-state">Loading your bookings...</div>;
  if (!bookings.length) return <div className="empty-state"><CalendarDays size={27}/><h3>No bookings yet</h3><p>Your booking requests will appear here once submitted.</p></div>;
  return <div className="booking-list">{bookings.map(b => <article className="booking-row" key={b.id}><div className="booking-main"><div className="booking-service-icon"><Wrench size={19}/></div><div><h3>{b.services?.name || "Home service"}</h3><p>{role === "provider" || role === "admin" ? `Customer: ${b.customer?.full_name || "Customer"} · ${b.customer?.phone || b.phone}` : `Phone: ${b.phone}`}</p><p><MapPin size={13}/> {b.address}</p><p><CalendarDays size={13}/> {new Date(b.preferred_date + "T00:00:00").toLocaleDateString()} · {b.preferred_time}</p>{b.description && <p className="booking-description">{b.description}</p>}</div></div><div className="booking-controls"><span className={`status-pill ${b.status}`}>{b.status}</span><div className="action-buttons">{(role === "provider" || role === "admin") && b.status === "pending" && <button disabled={busy === b.id} onClick={() => onStatus(b.id, "accepted")}>Accept</button>}{(role === "provider" || role === "admin") && b.status === "accepted" && <button disabled={busy === b.id} onClick={() => onStatus(b.id, "completed")}>Complete</button>}{role === "customer" && ["pending","accepted"].includes(b.status) && <button className="cancel-action" disabled={busy === b.id} onClick={() => onStatus(b.id, "cancelled")}>Cancel</button>}</div></div></article>)}</div>;
}

export default App;