"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import {
  createSessionToken,
  safeEqual,
  SESSION_COOKIE,
  type Session,
} from "@/lib/auth-token";
import { hashPassword, verifyPassword } from "@/lib/password";
import type { DirectoryUser } from "@/lib/user-directory";
import { randomBytes } from "crypto";

export type LoginState = { error: string | null };
export type RegisterState = { error: string | null };
export type ChangePasswordState = { error: string | null; success: boolean };
export type ProfileState = { error: string | null; success: boolean };
export type { Session } from "@/lib/auth-token";

const SESSION_SECONDS = 60 * 60 * 8;
const TOKEN_BYTES = 32;

function generateToken(): string {
  return randomBytes(TOKEN_BYTES).toString("hex");
}

function generateVerificationToken(): string {
  return randomBytes(TOKEN_BYTES).toString("hex");
}

async function getUserByEmail(email: string) {
  try {
    const supabase = createClient();
    const { data, error } = await supabase
      .from("users")
      .select("id, username, email, password_hash, full_name, role, is_active, email_verified, failed_login_attempts, locked_until")
      .eq("email", email)
      .maybeSingle();

    if (error) throw error;
    if (data) return data as { id: string; username: string; email: string; password_hash: string; full_name: string; role: string; is_active: boolean; email_verified: boolean; failed_login_attempts: number; locked_until: string | null };
  } catch {
    // Supabase no disponible - usar fallback
  }

  // Fallback a archivo (siempre, por si Supabase no lo tiene)
  const { storeGetUserByEmail } = await import("@/lib/user-store");
  return await storeGetUserByEmail(email);
}

async function getUserByUsername(username: string) {
  try {
    const supabase = createClient();
    const { data, error } = await supabase
      .from("users")
      .select("id, username, email, password_hash, full_name, role, is_active, email_verified, failed_login_attempts, locked_until")
      .eq("username", username)
      .maybeSingle();

    if (error) throw error;
    if (data) return data as { id: string; username: string; email: string; password_hash: string; full_name: string; role: string; is_active: boolean; email_verified: boolean; failed_login_attempts: number; locked_until: string | null };
  } catch {
    // Supabase no disponible - usar fallback
  }

  // Fallback a archivo (siempre, por si Supabase no lo tiene)
  const { storeGetUserByUsername } = await import("@/lib/user-store");
  return await storeGetUserByUsername(username);
}

async function getUserById(id: string) {
  try {
    const supabase = createClient();
    const { data, error } = await supabase
      .from("users")
      .select("id, username, email, password_hash, full_name, role, is_active, email_verified, failed_login_attempts, locked_until, email_verification_token, email_verification_expires, password_reset_token, password_reset_expires")
      .eq("id", id)
      .maybeSingle();

    if (error) throw error;
    if (data) return data;
  } catch {
    // Supabase no disponible - usar fallback
  }

  const { storeGetUserById } = await import("@/lib/user-store");
  return await storeGetUserById(id);
}

async function logAudit(userId: string | null, action: string, details: Record<string, unknown> = {}) {
  try {
    const supabase = createClient();
    await supabase.from("user_audit_logs").insert({
      user_id: userId,
      action,
      details,
    });
  } catch {
    // Supabase no disponible - ignorar audit log
  }
}

function isAccountLocked(lockedUntil: string | null): boolean {
  if (!lockedUntil) return false;
  return new Date(lockedUntil) > new Date();
}

async function setSessionCookie(session: Session): Promise<void> {
  const token = await createSessionToken(session);
  const store = await cookies();
  store.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_SECONDS,
  });
}

async function createUserSession(userId: string, ipAddress?: string, userAgent?: string): Promise<void> {
  const supabase = createClient();
  const token = generateToken();
  const expiresAt = new Date(Date.now() + SESSION_SECONDS * 1000);
  
  await supabase.from("user_sessions").insert({
    user_id: userId,
    session_token: token,
    ip_address: ipAddress,
    user_agent: userAgent,
    expires_at: expiresAt.toISOString(),
  });
}

export async function loginAction(
  _previous: LoginState,
  formData: FormData
): Promise<LoginState> {
  const username = String(formData.get("username") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");

  if (!username || !password) {
    return { error: "Usuario y contraseña son requeridos." };
  }

  // 1) Intentar login demo (compatibilidad hacia atrás)
  const isDemoUser = safeEqual(username, "demo") || safeEqual(username, "demo@proyectos.com");
  const isDemoPassword = safeEqual(password, "proyectyzr2026");

  if (isDemoUser && isDemoPassword) {
    const session: Session = {
      sub: "00000000-0000-0000-0000-000000000000",
      email: "demo@proyectos.com",
      name: "Usuario Demo",
      role: "demo",
      email_verified: true,
      exp: Date.now() + SESSION_SECONDS * 1000,
    };
    await setSessionCookie(session);
    redirect("/dashboard");
  }

  // 2) Buscar usuario en la base de datos (por username o email)
  let user;
  try {
    user = await getUserByUsername(username) ?? await getUserByEmail(username);
  } catch {
    return { error: "Usuario o contraseña incorrectos." };
  }

  if (!user || !user.is_active) {
    await logAudit(null, "login_failed", { email: username, reason: "user_not_found_or_inactive" });
    return { error: "Usuario o contraseña incorrectos." };
  }

  if (isAccountLocked(user.locked_until)) {
    await logAudit(user.id, "login_failed", { reason: "account_locked" });
    return { error: "Cuenta bloqueada temporalmente. Intente más tarde." };
  }

  const validPassword = await verifyPassword(password, user.password_hash);
  if (!validPassword) {
    // Incrementar intentos fallidos
    const newAttempts = (user.failed_login_attempts ?? 0) + 1;
    const updates: Record<string, unknown> = { failed_login_attempts: newAttempts };
    
    if (newAttempts >= 5) {
      updates.locked_until = new Date(Date.now() + 15 * 60 * 1000).toISOString(); // 15 min
    }
    
    try {
      const supabase = createClient();
      await supabase.from("users").update(updates).eq("id", user.id);
    } catch {
      // Fallback
      const { storeUpdateUser } = await import("@/lib/user-store");
      await storeUpdateUser(user.id, updates as Parameters<typeof storeUpdateUser>[1]);
    }

    try {
      await logAudit(user.id, "login_failed", { attempts: newAttempts });
    } catch { /* ignorar */ }
    return { error: "Usuario o contraseña incorrectos." };
  }

  // Login exitoso - resetear intentos fallidos
  try {
    const supabase = createClient();
    await supabase.from("users").update({ 
      failed_login_attempts: 0, 
      locked_until: null,
      last_login: new Date().toISOString() 
    }).eq("id", user.id);
  } catch {
    // Fallback
    const { storeUpdateUser } = await import("@/lib/user-store");
    await storeUpdateUser(user.id, {
      failed_login_attempts: 0,
      locked_until: null,
      last_login: new Date().toISOString(),
    });
  }

  const session: Session = {
    sub: user.id,
    email: user.email,
    name: user.full_name,
    role: user.role as Session["role"],
    email_verified: user.email_verified,
    exp: Date.now() + SESSION_SECONDS * 1000,
  };

  await setSessionCookie(session);
  await logAudit(user.id, "login_success", {});
  redirect("/dashboard");
}

export async function logoutAction(): Promise<void> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  
  if (token) {
    try {
      const parts = token.split(".");
      if (parts.length === 2) {
        const payload = JSON.parse(atob(parts[0].replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(parts[0].length / 4) * 4, "=")));
        if (payload.sub) {
          const supabase = createClient();
          // Invalidar todas las sesiones del usuario
          await supabase.from("user_sessions").delete().eq("user_id", payload.sub);
        }
      }
    } catch {
      // Ignorar errores de parsing
    }
  }
  
  store.delete(SESSION_COOKIE);
  redirect("/login");
}

export async function registerAction(
  _previous: RegisterState,
  formData: FormData
): Promise<RegisterState> {
  const username = String(formData.get("username") ?? "").trim().toLowerCase();
  const fullName = String(formData.get("full_name") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  const confirmPassword = String(formData.get("confirm_password") ?? "");

  if (!username || !fullName || !email || !password) {
    return { error: "Todos los campos son requeridos." };
  }

  if (username.length < 3) {
    return { error: "El usuario debe tener al menos 3 caracteres." };
  }

  if (!/^[a-z0-9_]+$/.test(username)) {
    return { error: "El usuario solo puede contener letras, números y guiones bajos." };
  }

  if (password !== confirmPassword) {
    return { error: "Las contraseñas no coinciden." };
  }

  if (password.length < 8) {
    return { error: "La contraseña debe tener al menos 8 caracteres." };
  }

  const supabase = createClient();

  // Verificar si el username ya existe (Supabase + fallback)
  let usernameExists = false;
  let emailExists = false;
  try {
    const { data: existingUsername } = await supabase
      .from("users")
      .select("id")
      .eq("username", username)
      .maybeSingle();
    usernameExists = !!existingUsername;

    const { data: existing } = await supabase
      .from("users")
      .select("id")
      .eq("email", email)
      .maybeSingle();
    emailExists = !!existing;
  } catch {
    // Supabase no disponible - verificar solo en fallback
    const { storeGetUserByUsername, storeGetUserByEmail } = await import("@/lib/user-store");
    usernameExists = !!(await storeGetUserByUsername(username));
    emailExists = !!(await storeGetUserByEmail(email));
  }

  if (usernameExists) {
    return { error: "Ya existe un usuario con este nombre de usuario." };
  }

  if (emailExists) {
    return { error: "Ya existe un usuario con este correo electrónico." };
  }

  // Hash de la contraseña
  const passwordHash = await hashPassword(password);
  const verificationToken = generateVerificationToken();

  // Crear usuario: intentar Supabase primero, fallback a cookies
  let newUser: { id: string; username: string; email: string; full_name: string; role: string; email_verified: boolean } | null = null;

  try {
    const { data, error: userError } = await supabase
      .from("users")
      .insert({
        username,
        email,
        password_hash: passwordHash,
        full_name: fullName,
        role: "user",
        is_active: true,
        email_verified: false,
        email_verification_token: verificationToken,
        email_verification_expires: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
      })
      .select("id, username, email, full_name, role, email_verified")
      .maybeSingle();

    if (userError) throw userError;
    newUser = data;
  } catch {
    // Supabase no disponible - usar fallback archivo
    const { storeCreateUser } = await import("@/lib/user-store");
    const fallbackUser = await storeCreateUser({
      username,
      email,
      password,
      full_name: fullName,
    });
    newUser = {
      id: fallbackUser.id,
      username: fallbackUser.username,
      email: fallbackUser.email,
      full_name: fallbackUser.full_name,
      role: fallbackUser.role,
      email_verified: fallbackUser.email_verified,
    };
  }

  if (!newUser) {
    return { error: "No se pudo crear el usuario. Intente nuevamente." };
  }

  // Crear perfil asociado (solo si Supabase disponible)
  try {
    await supabase.from("profiles").insert({
      id: newUser.id,
      full_name: fullName,
      email,
      role: newUser.role,
      user_id: newUser.id,
    });
  } catch {
    // Ignorar si Supabase no disponible
  }

  // Log de auditoría (solo si Supabase disponible)
  try {
    await logAudit(newUser.id, "user_registered", { email, email_verified: false });
  } catch {
    // Ignorar
  }

  // Crear sesión automáticamente (aunque email no verificado)
  const session: Session = {
    sub: newUser.id,
    email: newUser.email,
    name: newUser.full_name,
    role: newUser.role as Session["role"],
    email_verified: newUser.email_verified,
    exp: Date.now() + SESSION_SECONDS * 1000,
  };

  await setSessionCookie(session);
  redirect("/dashboard?verify-email=true");
}

export async function changePasswordAction(
  _previous: ChangePasswordState,
  formData: FormData
): Promise<ChangePasswordState> {
  const currentPassword = String(formData.get("current_password") ?? "");
  const newPassword = String(formData.get("new_password") ?? "");
  const confirmPassword = String(formData.get("confirm_password") ?? "");

  if (!currentPassword || !newPassword || !confirmPassword) {
    return { error: "Todos los campos son requeridos.", success: false };
  }

  if (newPassword !== confirmPassword) {
    return { error: "Las contraseñas nuevas no coinciden.", success: false };
  }

  if (newPassword.length < 8) {
    return { error: "La contraseña debe tener al menos 8 caracteres.", success: false };
  }

  const session = await getSession();
  if (!session) {
    return { error: "Sesión expirada. Inicie sesión nuevamente.", success: false };
  }

  const user = await getUserById(session.sub);
  if (!user) {
    // Usuario demo - permitir cambio (password hardcoded, se ignora)
    if (session.sub === "00000000-0000-0000-0000-000000000000") {
      return { error: null, success: true };
    }
    return { error: "Usuario no encontrado.", success: false };
  }

  const validPassword = await verifyPassword(currentPassword, user.password_hash);
  if (!validPassword) {
    // Usuario demo - password hardcoded, permitir cambio
    if (session.sub === "00000000-0000-0000-0000-000000000000" && currentPassword === "proyectyzr2026") {
      return { error: null, success: true };
    }
    return { error: "La contraseña actual es incorrecta.", success: false };
  }

  const newPasswordHash = await hashPassword(newPassword);
  const supabase = createClient();

  try {
    const { error } = await supabase
      .from("users")
      .update({ password_hash: newPasswordHash })
      .eq("id", session.sub);

    if (error) throw error;
  } catch {
    // Supabase no disponible - usar fallback
    const { storeUpdateUser } = await import("@/lib/user-store");
    const updated = await storeUpdateUser(session.sub, { password_hash: newPasswordHash });
    if (!updated) {
      return { error: "No se pudo cambiar la contraseña.", success: false };
    }
  }

  try {
    await logAudit(session.sub, "password_changed", {});
  } catch {
    // Ignorar
  }
  return { error: null, success: true };
}

export async function updateProfileAction(
  _previous: ProfileState,
  formData: FormData
): Promise<ProfileState> {
  const fullName = String(formData.get("full_name") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim().toLowerCase();

  if (!fullName || !email) {
    return { error: "Nombre y email son requeridos.", success: false };
  }

  const session = await getSession();
  if (!session) {
    return { error: "Sesión expirada.", success: false };
  }

  const supabase = createClient();

  // Verificar si el email ya existe en otro usuario
  const { data: existing } = await supabase
    .from("users")
    .select("id")
    .eq("email", email)
    .neq("id", session.sub)
    .maybeSingle();

  if (existing) {
    return { error: "Ya existe un usuario con este correo electrónico.", success: false };
  }

  const { error } = await supabase
    .from("users")
    .update({ full_name: fullName, email })
    .eq("id", session.sub);

  if (error) {
    return { error: "No se pudo actualizar el perfil.", success: false };
  }

  // Actualizar también el perfil
  await supabase.from("profiles").update({ full_name: fullName, email }).eq("id", session.sub);

  await logAudit(session.sub, "profile_updated", { full_name: fullName, email });
  return { error: null, success: true };
}

export async function requestPasswordResetAction(
  _previous: { error: string | null },
  formData: FormData
): Promise<{ error: string | null }> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();

  if (!email) {
    return { error: "El correo electrónico es requerido." };
  }

  const user = await getUserByEmail(email);
  if (!user) {
    // Por seguridad, no revelar si el email existe
    return { error: null };
  }

  const resetToken = generateToken();
  const resetExpires = new Date(Date.now() + 60 * 60 * 1000); // 1 hora

  const supabase = createClient();
  const { error } = await supabase
    .from("users")
    .update({
      password_reset_token: resetToken,
      password_reset_expires: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
    })
    .eq("id", user.id);

  if (error) {
    return { error: "No se pudo generar el token de recuperación." };
  }

  await logAudit(user.id, "password_reset_requested", { email });

  // TODO: Enviar email con el token de reset
  // En desarrollo, loggeamos el token
  console.log(`[DEV] Password reset token for ${email}: ${resetToken}`);
  
  return { error: null };
}

export async function resetPasswordAction(
  _previous: { error: string | null; success: boolean },
  formData: FormData
): Promise<{ error: string | null; success: boolean }> {
  const token = String(formData.get("token") ?? "");
  const password = String(formData.get("password") ?? "");
  const confirmPassword = String(formData.get("confirm_password") ?? "");

  if (!token || !password || !confirmPassword) {
    return { error: "Todos los campos son requeridos.", success: false };
  }

  if (password !== confirmPassword) {
    return { error: "Las contraseñas no coinciden.", success: false };
  }

  if (password.length < 8) {
    return { error: "La contraseña debe tener al menos 8 caracteres.", success: false };
  }

  const supabase = createClient();
  const { data: user, error: userError } = await supabase
    .from("users")
    .select("id, password_reset_expires")
    .eq("password_reset_token", token)
    .maybeSingle();

  if (userError || !user) {
    return { error: "Token inválido o expirado.", success: false };
  }

  if (new Date(user.password_reset_expires) < new Date()) {
    return { error: "El token ha expirado.", success: false };
  }

  const passwordHash = await hashPassword(password);
  const { error } = await supabase
    .from("users")
    .update({
      password_hash: passwordHash,
      password_reset_token: null,
      password_reset_expires: null,
    })
    .eq("id", user.id);

  if (error) {
    return { error: "No se pudo restablecer la contraseña.", success: false };
  }

  await logAudit(user.id, "password_reset_completed", {});
  return { error: null, success: true };
}

export async function verifyEmailAction(
  _previous: { error: string | null; success: boolean },
  formData: FormData
): Promise<{ error: string | null; success: boolean }> {
  const token = String(formData.get("token") ?? "");

  if (!token) {
    return { error: "Token de verificación requerido.", success: false };
  }

  const supabase = createClient();
  const { data: user, error: userError } = await supabase
    .from("users")
    .select("id, email_verification_expires")
    .eq("email_verification_token", token)
    .maybeSingle();

  if (userError || !user) {
    return { error: "Token de verificación inválido.", success: false };
  }

  if (new Date(user.email_verification_expires) < new Date()) {
    return { error: "El token de verificación ha expirado.", success: false };
  }

  const { error } = await supabase
    .from("users")
    .update({
      email_verified: true,
      email_verification_token: null,
      email_verification_expires: null,
    })
    .eq("id", user.id);

  if (error) {
    return { error: "No se pudo verificar el email.", success: false };
  }

  await logAudit(user.id, "email_verified", {});
  return { error: null, success: true };
}

export async function resendVerificationEmailAction(
  _previous: { error: string | null },
  formData: FormData
): Promise<{ error: string | null }> {
  const session = await getSession();
  if (!session) {
    return { error: "Sesión expirada." };
  }

  const user = await getUserById(session.sub);
  if (!user || user.email_verified) {
    return { error: "No se puede reenviar." };
  }

  const newToken = generateVerificationToken();
  const supabase = createClient();
  const { error } = await supabase
    .from("users")
    .update({
      email_verification_token: newToken,
      email_verification_expires: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
    })
    .eq("id", session.sub);

  if (error) {
    return { error: "No se pudo reenviar el email." };
  }

  // TODO: Enviar email
  console.log(`[DEV] Verification token for ${user.email}: ${newToken}`);
  
  return { error: null };
}

// Helper para obtener sesión en Server Actions
async function getSession(): Promise<Session | null> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (!token) return null;

  const parts = token.split(".");
  if (parts.length !== 2) return null;

  try {
    const payload = JSON.parse(atob(parts[0].replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(parts[0].length / 4) * 4, "=")));
    if (!payload || typeof payload.exp !== "number") return null;
    if (payload.exp <= Date.now()) return null;
    return payload as Session;
  } catch {
    return null;
  }
}

// Admin actions
export async function adminListUsersAction(): Promise<{ users: DirectoryUser[]; error: string | null }> {
  const session = await getSession();
  if (!session || (session.role !== "admin" && session.role !== "demo")) {
    return { users: [], error: "No autorizado" };
  }

  const { collectDirectoryUsers } = await import("@/lib/user-directory");
  const combined = await collectDirectoryUsers();

  return { users: combined, error: null };
}

/** Directorio de usuarios: visible para cualquier sesión autenticada. */
export async function directoryListUsersAction(): Promise<{ users: DirectoryUser[]; error: string | null }> {
  const session = await getSession();
  if (!session) {
    return { users: [], error: "No autorizado" };
  }

  const { collectDirectoryUsers } = await import("@/lib/user-directory");
  const combined = await collectDirectoryUsers();

  return { users: combined, error: null };
}

export async function adminUpdateUserAction(
  _previous: { error: string | null; success: boolean },
  formData: FormData
): Promise<{ error: string | null; success: boolean }> {
  const session = await getSession();
  if (!session || (session.role !== "admin" && session.role !== "demo")) {
    return { error: "No autorizado", success: false };
  }

  const userId = String(formData.get("user_id") ?? "");
  const role = String(formData.get("role") ?? "");
  const isActive = formData.get("is_active") === "true";

  if (!userId || !role) {
    return { error: "Datos incompletos", success: false };
  }

  try {
    const supabase = createClient();
    const { error } = await supabase
      .from("users")
      .update({ role, is_active: isActive })
      .eq("id", userId);
    if (error) throw error;
  } catch {
    // Fallback
    const { storeUpdateUser } = await import("@/lib/user-store");
    const updated = await storeUpdateUser(userId, {
      role: role as "user" | "admin" | "demo",
      is_active: isActive,
    });
    if (!updated) {
      return { error: "No se pudo actualizar el usuario", success: false };
    }
  }

  try {
    await logAudit(session.sub, "admin_user_updated", { target_user_id: userId, role, is_active: isActive });
  } catch { /* ignorar */ }
  return { error: null, success: true };
}

export async function adminDeleteUserAction(
  _previous: { error: string | null; success: boolean },
  formData: FormData
): Promise<{ error: string | null; success: boolean }> {
  const session = await getSession();
  if (!session || (session.role !== "admin" && session.role !== "demo")) {
    return { error: "No autorizado", success: false };
  }

  const userId = String(formData.get("user_id") ?? "");
  if (!userId) {
    return { error: "ID de usuario requerido", success: false };
  }

  if (userId === session.sub) {
    return { error: "No puede eliminarse a sí mismo", success: false };
  }

  try {
    const supabase = createClient();
    const { error } = await supabase.from("users").delete().eq("id", userId);
    if (error) throw error;
  } catch {
    // Fallback
    const { storeDeleteUser } = await import("@/lib/user-store");
    const deleted = await storeDeleteUser(userId);
    if (!deleted) {
      return { error: "No se pudo eliminar el usuario", success: false };
    }
  }

  try {
    await logAudit(session.sub, "admin_user_deleted", { target_user_id: userId });
  } catch { /* ignorar */ }
  return { error: null, success: true };
}

export async function adminCreateUserAction(
  _previous: { error: string | null; success: boolean },
  formData: FormData
): Promise<{ error: string | null; success: boolean }> {
  const session = await getSession();
  if (!session || (session.role !== "admin" && session.role !== "demo")) {
    return { error: "No autorizado", success: false };
  }

  const username = String(formData.get("username") ?? "").trim().toLowerCase();
  const fullName = String(formData.get("full_name") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  const role = String(formData.get("role") ?? "user") as "user" | "admin" | "demo";

  if (!username || !fullName || !email || !password) {
    return { error: "Todos los campos son requeridos", success: false };
  }

  if (username.length < 3) {
    return { error: "El usuario debe tener al menos 3 caracteres", success: false };
  }

  if (password.length < 8) {
    return { error: "La contraseña debe tener al menos 8 caracteres", success: false };
  }

  // Verificar duplicados en Supabase y en el archivo local
  const { storeGetUserByUsername, storeGetUserByEmail } = await import("@/lib/user-store");
  try {
    const supabase = createClient();
    const { data: existingUsername } = await supabase
      .from("users")
      .select("id")
      .eq("username", username)
      .maybeSingle();
    if (existingUsername) {
      return { error: "Ya existe un usuario con este nombre", success: false };
    }
    const { data: existingEmail } = await supabase
      .from("users")
      .select("id")
      .eq("email", email)
      .maybeSingle();
    if (existingEmail) {
      return { error: "Ya existe un usuario con este email", success: false };
    }
  } catch {
    // Supabase no disponible - se verifica solo en el archivo
  }
  if (await storeGetUserByUsername(username)) {
    return { error: "Ya existe un usuario con este nombre", success: false };
  }
  if (await storeGetUserByEmail(email)) {
    return { error: "Ya existe un usuario con este email", success: false };
  }

  // Crear usuario: Supabase primero, fallback a archivo local (nunca lanza 500)
  let createdInSupabase = false;
  let createdUserId: string | null = null;
  try {
    const supabase = createClient();
    const passwordHash = await hashPassword(password);
    const { data, error: userError } = await supabase
      .from("users")
      .insert({
        username,
        email,
        password_hash: passwordHash,
        full_name: fullName,
        role,
        is_active: true,
        email_verified: false,
      })
      .select("id")
      .maybeSingle();
    if (userError) throw userError;
    createdInSupabase = true;
    createdUserId = data?.id ?? null;
  } catch {
    // Supabase no disponible - se usará el fallback archivo
  }

  if (!createdInSupabase) {
    try {
      const { storeCreateUser } = await import("@/lib/user-store");
      const created = await storeCreateUser({ username, email, password, full_name: fullName, role });
      createdUserId = created.id;
    } catch {
      return { error: "No se pudo crear el usuario", success: false };
    }
  }

  // Perfil asociado (best-effort, solo si Supabase está disponible)
  if (createdUserId) {
    try {
      const supabase = createClient();
      await supabase.from("profiles").insert({
        id: createdUserId,
        full_name: fullName,
        email,
        role,
        user_id: createdUserId,
      });
    } catch {
      // Ignorar si Supabase no disponible
    }
  }

  try {
    await logAudit(session.sub, "admin_user_created", { username, email, role });
  } catch { /* ignorar */ }

  return { error: null, success: true };
}
