// Cliente da API de gerenciamento de alunos.
// Em produção o front consome a API publicada no Render.
const API_URL =
  process.env.NEXT_PUBLIC_API_URL ??
  "https://gerenciamento-alunos-9ejd.onrender.com";

export type Papel = "PROFESSOR" | "ALUNO";

export interface Professor {
  id: string;
  nome: string;
  email: string;
  disciplina?: string | null;
  criadoEm?: string;
}

export interface Aluno {
  id: string;
  nome: string;
  email: string;
  matricula: string;
  deveTrocarSenha?: boolean;
  criadoEm: string;
  _count?: { tarefas: number };
}

export type StatusTarefa = "DEFINIDA" | "EM_PROGRESSO" | "COMPLETA";

export type Dificuldade = "FACIL" | "MEDIA" | "DIFICIL";

export interface Tarefa {
  id: string;
  titulo: string;
  descricao?: string | null;
  prazo?: string | null;
  status: StatusTarefa;
  progresso: number;
  dificuldade?: Dificuldade | null;
  duvida?: string | null;
  alunoId: string;
  criadoEm: string;
}

export interface ApiErro {
  erro?: string;
  detalhes?: unknown;
}

// --- Sessão (token + papel) ---------------------------------------------

const TOKEN_KEY = "ga_token";
const PAPEL_KEY = "ga_papel";

export function getToken(): string | null {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem(TOKEN_KEY);
}

export function getPapel(): Papel | null {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem(PAPEL_KEY) as Papel | null;
}

export function salvarSessao(token: string, papel: Papel): void {
  window.localStorage.setItem(TOKEN_KEY, token);
  window.localStorage.setItem(PAPEL_KEY, papel);
}

export function clearToken(): void {
  window.localStorage.removeItem(TOKEN_KEY);
  window.localStorage.removeItem(PAPEL_KEY);
}

interface ApiOptions {
  method?: string;
  body?: unknown;
  auth?: boolean;
}

// Faz uma requisição à API e devolve o status HTTP junto com o corpo.
export async function api<T>(
  path: string,
  options: ApiOptions = {},
): Promise<{ status: number; data: T }> {
  const { method = "GET", body, auth = false } = options;

  const headers: Record<string, string> = {};
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (auth) {
    const token = getToken();
    if (token) headers["Authorization"] = `Bearer ${token}`;
  }

  const resp = await fetch(`${API_URL}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  let data: unknown = null;
  const texto = await resp.text();
  if (texto) {
    try {
      data = JSON.parse(texto);
    } catch {
      data = texto;
    }
  }

  return { status: resp.status, data: data as T };
}
