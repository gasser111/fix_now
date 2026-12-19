import { createClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const db = supabaseUrl && serviceKey ? createClient(supabaseUrl, serviceKey, { auth: { persistSession: false } }) : null;

function send(res, status, payload) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json");
  res.end(JSON.stringify(payload));
}
function routePath(req) {
  const p = req.query?.path;
  if (Array.isArray(p)) return "/" + p.join("/");
  if (typeof p === "string") return "/" + p;
  return new URL(req.url, "https://fix-now.local").pathname.replace(/^\/api/, "") || "/";
}
async function getUser(req) {
  const header = req.headers.authorization || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : "";
  if (!token) return null;
  const { data, error } = await db.auth.getUser(token);
  if (error || !data.user) return null;
  const { data: profile, error: profileError } = await db.from("profiles").select("id,full_name,phone,role").eq("id", data.user.id).single();
  if (profileError) return null;
  return { ...data.user, profile };
}
function validText(value, max = 500) {
  return typeof value === "string" && value.trim().length > 0 && value.trim().length <= max;
}

export default async function handler(req, res) {
  if (!db) return send(res, 500, { error: "Server is not configured. Add SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in Vercel." });
  try {
    const path = routePath(req);
    if (req.method === "GET" && path === "/services") {
      const { data, error } = await db.from("services").select("id,name,description,icon").eq("is_active", true).order("name");
      if (error) throw error;
      return send(res, 200, { services: data || [] });
    }

    const user = await getUser(req);
    if (!user) return send(res, 401, { error: "Please sign in to continue." });
    const role = user.profile.role;

    if (req.method === "GET" && path === "/bookings") {
      let query = db.from("bookings").select("*,services(name,icon),customer:profiles!bookings_customer_id_fkey(full_name,phone),provider:profiles!bookings_provider_id_fkey(full_name)").order("created_at", { ascending: false });
      if (role === "customer") query = query.eq("customer_id", user.id);
      if (role === "provider") query = query.or(`provider_id.eq.${user.id},and(provider_id.is.null,status.eq.pending)`);
      const { data, error } = await query;
      if (error) throw error;
      return send(res, 200, { bookings: data || [] });
    }

    if (req.method === "POST" && path === "/bookings") {
      const body = req.body || {};
      if (!validText(body.service_id, 80) || !validText(body.address, 300) || !validText(body.phone, 30) || !validText(body.preferred_date, 10) || !validText(body.preferred_time, 40)) {
        return send(res, 400, { error: "Please complete all required booking fields." });
      }
      if (role !== "customer" && role !== "admin") return send(res, 403, { error: "Only customer accounts can create bookings." });
      if (body.preferred_date < new Date().toISOString().slice(0, 10)) return send(res, 400, { error: "Choose today or a future date." });
      const { data, error } = await db.from("bookings").insert({
        customer_id: user.id, service_id: body.service_id, address: body.address.trim(),
        phone: body.phone.trim(), preferred_date: body.preferred_date, preferred_time: body.preferred_time,
        description: (body.description || "").trim().slice(0, 1500), status: "pending"
      }).select().single();
      if (error) throw error;
      return send(res, 201, { booking: data });
    }

    const bookingMatch = path.match(/^\/bookings\/([0-9a-f-]+)$/i);
    if (req.method === "PATCH" && bookingMatch) {
      const id = bookingMatch[1];
      const { data: booking, error: findError } = await db.from("bookings").select("id,customer_id,provider_id,status").eq("id", id).single();
      if (findError || !booking) return send(res, 404, { error: "Booking not found." });
      const nextStatus = req.body?.status;
      if (!["accepted", "completed", "cancelled"].includes(nextStatus)) return send(res, 400, { error: "Invalid booking status." });
      if (role === "customer") {
        if (booking.customer_id !== user.id || nextStatus !== "cancelled" || !["pending", "accepted"].includes(booking.status)) return send(res, 403, { error: "You cannot make this booking change." });
      } else if (role === "provider") {
        if (booking.provider_id !== user.id || !["accepted", "completed"].includes(nextStatus)) return send(res, 403, { error: "You cannot make this booking change." });
      } else if (role !== "admin") {
        return send(res, 403, { error: "Not allowed." });
      }
      const changes = { status: nextStatus, updated_at: new Date().toISOString() };\n      if (role === "provider" && nextStatus === "accepted" && booking.provider_id === null) changes.provider_id = user.id;\n      const { data, error } = await db.from("bookings").update(changes).eq("id", id).select().single();
      if (error) throw error;
      return send(res, 200, { booking: data });
    }

    if (path === "/admin/users" && req.method === "GET") {
      if (role !== "admin") return send(res, 403, { error: "Admin access required." });
      const { data, error } = await db.from("profiles").select("id,full_name,phone,role,created_at").order("created_at", { ascending: false }).limit(200);
      if (error) throw error;
      return send(res, 200, { users: data || [] });
    }
    const roleMatch = path.match(/^\/admin\/users\/([0-9a-f-]+)\/role$/i);
    if (req.method === "PATCH" && roleMatch) {
      if (role !== "admin") return send(res, 403, { error: "Admin access required." });
      const newRole = req.body?.role;
      if (!["customer", "provider", "admin"].includes(newRole)) return send(res, 400, { error: "Invalid role." });
      if (roleMatch[1] === user.id && newRole !== "admin") return send(res, 400, { error: "You cannot remove your own admin role." });
      const { data, error } = await db.from("profiles").update({ role: newRole }).eq("id", roleMatch[1]).select("id,full_name,role").single();
      if (error) throw error;
      return send(res, 200, { user: data });
    }

    if (req.method === "GET" && path === "/admin/summary") {
      if (role !== "admin") return send(res, 403, { error: "Admin access required." });
      const [users, bookings, pending, completed] = await Promise.all([
        db.from("profiles").select("id", { count: "exact", head: true }),
        db.from("bookings").select("id", { count: "exact", head: true }),
        db.from("bookings").select("id", { count: "exact", head: true }).eq("status", "pending"),
        db.from("bookings").select("id", { count: "exact", head: true }).eq("status", "completed")
      ]);
      return send(res, 200, { users: users.count || 0, bookings: bookings.count || 0, pending: pending.count || 0, completed: completed.count || 0 });
    }

    return send(res, 404, { error: "API route not found." });
  } catch (error) {
    console.error("Fix Now API error:", error);
    return send(res, 500, { error: error.message || "Unexpected server error." });
  }
}