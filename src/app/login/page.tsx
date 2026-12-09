"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { api, salvarSessao, type ApiErro, type Papel, type Professor } from "@/lib/api";

type Modo = "login" | "cadastro";

export default function LoginPage() {
  const router = useRouter();
  const [papel, setPapel] = useState<Papel>("PROFESSOR");
  const [modo, setModo] = useState<Modo>("login");
  const [erro, setErro] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [carregando, setCarregando] = useState(false);

  // Campos do formulário.
  const [nome, setNome] = useState("");
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [disciplina, setDisciplina] = useState("");

  function trocarPapel(novo: Papel) {
    setPapel(novo);
    setModo("login");
    setErro(null);
    setAviso(null);
  }

  function trocarModo(novo: Modo) {
    setModo(novo);
    setErro(null);
    setAviso(null);
  }

  async function entrar(e: React.FormEvent) {
    e.preventDefault();
    setErro(null);
    setCarregando(true);

    try {
      if (papel === "ALUNO") {
        const { status, data } = await api<{ token: string } & ApiErro>("/login/aluno", {
          method: "POST",
          body: { email: email.trim(), senha },
        });
        if (status === 200 && data.token) {
          salvarSessao(data.token, "ALUNO");
          router.push("/aluno");
          return;
        }
        setErro(data.erro ?? "Não foi possível entrar. Verifique os dados.");
        return;
      }

      const { status, data } = await api<{ token: string; professor: Professor } & ApiErro>(
        "/login",
        { method: "POST", body: { email: email.trim(), senha } },
      );

      if (status === 200 && data.token) {
        salvarSessao(data.token, "PROFESSOR");
        router.push("/dashboard");
        return;
      }

      setErro(data.erro ?? "Não foi possível entrar. Verifique os dados.");
    } catch {
      setErro("Falha de conexão com o servidor. Tente novamente.");
    } finally {
      setCarregando(false);
    }
  }

  async function cadastrar(e: React.FormEvent) {
    e.preventDefault();
    setErro(null);
    setCarregando(true);

    try {
      const { status, data } = await api<Professor & ApiErro>("/professores", {
        method: "POST",
        body: {
          nome: nome.trim(),
          email: email.trim(),
          senha,
          disciplina: disciplina.trim() || undefined,
        },
      });

      if (status === 201) {
        setModo("login");
        setSenha("");
        setDisciplina("");
        setAviso("Professor cadastrado com sucesso! Faça login para continuar.");
        return;
      }

      setErro(data.erro ?? "Não foi possível cadastrar.");
    } catch {
      setErro("Falha de conexão com o servidor. Tente novamente.");
    } finally {
      setCarregando(false);
    }
  }

  return (
    <main className="flex flex-1 items-center justify-center p-6 bg-gradient-to-br from-sky-50 to-slate-100">
      <div className="w-full max-w-md">
        <div className="mb-6 text-center">
          <h1 className="text-2xl font-bold text-slate-900">Gerenciamento de Alunos</h1>
          <p className="mt-1 text-sm text-slate-500">
            Entre como professor para gerenciar, ou como aluno para ver suas tarefas
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          {/* Seleção de perfil */}
          <div className="mb-4 grid grid-cols-2 gap-1 rounded-lg bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => trocarPapel("PROFESSOR")}
              className={`rounded-md px-3 py-2 text-sm font-medium transition ${
                papel === "PROFESSOR"
                  ? "bg-white text-sky-600 shadow-sm"
                  : "text-slate-500 hover:text-slate-700"
              }`}
            >
              Sou professor
            </button>
            <button
              type="button"
              onClick={() => trocarPapel("ALUNO")}
              className={`rounded-md px-3 py-2 text-sm font-medium transition ${
                papel === "ALUNO"
                  ? "bg-white text-sky-600 shadow-sm"
                  : "text-slate-500 hover:text-slate-700"
              }`}
            >
              Sou aluno
            </button>
          </div>

          {/* Alternância entre entrar e cadastrar (apenas professor) */}
          {papel === "PROFESSOR" && (
            <div className="mb-6 grid grid-cols-2 gap-1 rounded-lg bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => trocarModo("login")}
                className={`rounded-md px-3 py-2 text-sm font-medium transition ${
                  modo === "login"
                    ? "bg-white text-sky-600 shadow-sm"
                    : "text-slate-500 hover:text-slate-700"
                }`}
              >
                Entrar
              </button>
              <button
                type="button"
                onClick={() => trocarModo("cadastro")}
                className={`rounded-md px-3 py-2 text-sm font-medium transition ${
                  modo === "cadastro"
                    ? "bg-white text-sky-600 shadow-sm"
                    : "text-slate-500 hover:text-slate-700"
                }`}
              >
                Criar conta
              </button>
            </div>
          )}

          {aviso && (
            <div className="mb-4 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700">
              {aviso}
            </div>
          )}
          {erro && (
            <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
              {erro}
            </div>
          )}

          <form onSubmit={modo === "login" ? entrar : cadastrar} className="space-y-4">
            {modo === "cadastro" && (
              <Campo
                label="Nome"
                value={nome}
                onChange={setNome}
                placeholder="Maria Souza"
                required
              />
            )}

            <Campo
              label="Email"
              type="email"
              value={email}
              onChange={setEmail}
              placeholder={papel === "ALUNO" ? "seu.email@escola.com" : "maria@escola.com"}
              required
            />

            <Campo
              label="Senha"
              type="password"
              value={senha}
              onChange={setSenha}
              placeholder={modo === "cadastro" ? "mínimo 6 caracteres" : "sua senha"}
              required
            />

            {modo === "cadastro" && (
              <Campo
                label="Disciplina (opcional)"
                value={disciplina}
                onChange={setDisciplina}
                placeholder="Matemática"
              />
            )}

            <button
              type="submit"
              disabled={carregando}
              className="w-full rounded-lg bg-sky-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-sky-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {carregando
                ? "Aguarde..."
                : modo === "login"
                  ? `Entrar como ${papel === "ALUNO" ? "aluno" : "professor"}`
                  : "Cadastrar professor"}
            </button>
          </form>

          <p className="mt-4 text-center text-xs text-slate-400">
            {papel === "ALUNO"
              ? "O acesso do aluno é criado pelo professor (email e senha)."
              : modo === "login"
                ? "Ainda não tem conta? Use a aba Criar conta."
                : "Já tem conta? Use a aba Entrar."}
          </p>
        </div>
      </div>
    </main>
  );
}

function Campo({
  label,
  value,
  onChange,
  type = "text",
  placeholder,
  required,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  type?: string;
  placeholder?: string;
  required?: boolean;
}) {
  return (
    <label className="block">
      <span className="mb-1 block text-sm font-medium text-slate-600">{label}</span>
      <input
        type={type}
        value={value}
        required={required}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none transition focus:border-sky-500 focus:ring-2 focus:ring-sky-100"
      />
    </label>
  );
}
