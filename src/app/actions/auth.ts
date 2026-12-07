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

export type LoginState = { error: string | null };
export type RegisterState = { error: string | null };

const SESSION_SECONDS = 60 * 60 * 8;

async function getUserByEmail(email: string) {
  const supabase = createClient();
  const { data, error } = await supabase
    .from("users")
    .select("id, email, password_hash, full_name, role, is_active")
    .eq("email", email)
    .maybeSingle();

  if (error) throw error;
  return data as { id: string; email: string; password_hash: string; full_name: string; role: string; is_active: boolean } | null;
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
      exp: Date.now() + SESSION_SECONDS * 1000,
    };
    await setSessionCookie(session);
    redirect("/dashboard");
  }

  // 2) Buscar usuario en la base de datos
  let user;
  try {
    user = await getUserByEmail(username);
  } catch {
    return { error: "Usuario o contraseña incorrectos." };
  }

  if (!user || !user.is_active) {
    return { error: "Usuario o contraseña incorrectos." };
  }

  const validPassword = await verifyPassword(password, user.password_hash);
  if (!validPassword) {
    return { error: "Usuario o contraseña incorrectos." };
  }

  const session: Session = {
    sub: user.id,
    email: user.email,
    name: user.full_name,
    role: user.role as Session["role"],
    exp: Date.now() + SESSION_SECONDS * 1000,
  };

  await setSessionCookie(session);
  redirect("/dashboard");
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

export async function logoutAction(): Promise<void> {
  const store = await cookies();
  store.delete(SESSION_COOKIE);
  redirect("/login");
}

export async function registerAction(
  _previous: RegisterState,
  formData: FormData
): Promise<RegisterState> {
  const fullName = String(formData.get("full_name") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  const confirmPassword = String(formData.get("confirm_password") ?? "");

  if (!fullName || !email || !password) {
    return { error: "Todos los campos son requeridos." };
  }

  if (password !== confirmPassword) {
    return { error: "Las contraseñas no coinciden." };
  }

  if (password.length < 6) {
    return { error: "La contraseña debe tener al menos 6 caracteres." };
  }

  const supabase = createClient();

  // Verificar si el email ya existe
  const { data: existing } = await supabase
    .from("users")
    .select("id")
    .eq("email", email)
    .maybeSingle();

  if (existing) {
    return { error: "Ya existe un usuario con este correo electrónico." };
  }

  // Hash de la contraseña
  const passwordHash = await hashPassword(password);

  // Crear usuario en tabla users
  const { data: newUser, error: userError } = await supabase
    .from("users")
    .insert({
      email,
      password_hash: passwordHash,
      full_name: fullName,
      role: "user",
      is_active: true,
    })
    .select("id, email, full_name, role")
    .maybeSingle();

  if (userError || !newUser) {
    return { error: "No se pudo crear el usuario. Intente nuevamente." };
  }

  // Crear perfil asociado
  await supabase.from("profiles").insert({
    id: newUser.id,
    full_name: fullName,
    email,
    role: newUser.role,
    user_id: newUser.id,
  });

  // Crear sesión automáticamente
  const session: Session = {
    sub: newUser.id,
    email: newUser.email,
    name: newUser.full_name,
    role: newUser.role as Session["role"],
    exp: Date.now() + SESSION_SECONDS * 1000,
  };

  await setSessionCookie(session);
  redirect("/dashboard");
}
