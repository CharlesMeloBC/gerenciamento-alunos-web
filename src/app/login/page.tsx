"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { api, salvarSessao, type ApiErro, type Papel, type Professor } from "@/lib/api";

type Modo = "login" | "cadastro";

// Instrumentos oferecidos pelo conservatório + opção de adicionar outro.
const OUTRO = "__outro__";
const INSTRUMENTOS: { id: string; nome: string; sigla: string }[] = [
  { id: "Violoncelo", nome: "Violoncelo", sigla: "Vc" },
  { id: "Violino", nome: "Violino", sigla: "Vn" },
  { id: "Piano", nome: "Piano", sigla: "Pf" },
  { id: OUTRO, nome: "Adicionar instrumento", sigla: "+" },
];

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
  const [instrumentoOutro, setInstrumentoOutro] = useState("");

  // Carrossel de instrumentos.
  const [slide, setSlide] = useState(0);
  const [escolhido, setEscolhido] = useState<string | null>(null);

  function trocarPapel(novo: Papel) {
    setPapel(novo);
    setModo("login");
    setErro(null);
    setAviso(null);
    setSlide(0);
    setEscolhido(null);
    setInstrumentoOutro("");
  }

  function trocarModo(novo: Modo) {
    setModo(novo);
    setErro(null);
    setAviso(null);
    setSlide(0);
    setEscolhido(null);
    setInstrumentoOutro("");
  }

  async function entrar(e: React.FormEvent) {
    e.preventDefault();
    setErro(null);
    setCarregando(true);

    try {
      if (papel === "ALUNO") {
        const { status, data } = await api<{ token: string } & ApiErro>("/login/aluno", {
          method: "POST",
          // A senha vem do e-mail; o trim remove espaços colados acidentalmente na cópia.
          body: { email: email.trim(), senha: senha.trim() },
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
        { method: "POST", body: { email: email.trim(), senha: senha.trim() } },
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
    const disciplina = escolhido === OUTRO ? instrumentoOutro.trim() : (escolhido ?? "");
    if (!disciplina) {
      setAviso(null);
      setErro("Escolha o instrumento que você leciona.");
      return;
    }

    setErro(null);
    setCarregando(true);

    try {
      const { status, data } = await api<Professor & ApiErro>("/professores", {
        method: "POST",
        body: {
          nome: nome.trim(),
          email: email.trim(),
          senha,
          disciplina,
        },
      });

      if (status === 201) {
        setModo("login");
        setSenha("");
        setEscolhido(null);
        setInstrumentoOutro("");
        setSlide(0);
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
    <main className="flex flex-1 items-center justify-center p-6">
      <div className="w-full max-w-md">
        <div className="overflow-hidden rounded-2xl border border-wood-200 shadow-xl shadow-wood-900/10">
          <div className="wood-panel px-6 py-6 text-center">
            <p className="text-[0.7rem] uppercase tracking-[0.35em] text-brass-300">
              Conservatório
            </p>
            <h1 className="mt-1 font-serif text-2xl font-semibold text-wood-50">
              de Música
            </h1>
          </div>

          <div className="parchment p-6">
            {/* Seleção de perfil */}
            <div className="mb-6 grid grid-cols-2 gap-1 rounded-lg border border-wood-200 bg-wood-100 p-1">
              <button
                type="button"
                onClick={() => trocarPapel("PROFESSOR")}
                className={`rounded-md px-3 py-2 text-sm font-medium transition ${
                  papel === "PROFESSOR"
                    ? "bg-white text-wood-800 shadow-sm ring-1 ring-brass-400"
                    : "text-wood-500 hover:text-wood-700"
                }`}
              >
                Sou professor
              </button>
              <button
                type="button"
                onClick={() => trocarPapel("ALUNO")}
                className={`rounded-md px-3 py-2 text-sm font-medium transition ${
                  papel === "ALUNO"
                    ? "bg-white text-wood-800 shadow-sm ring-1 ring-brass-400"
                    : "text-wood-500 hover:text-wood-700"
                }`}
              >
                Sou aluno
              </button>
            </div>

            {aviso && (
              <div className="mb-4 rounded-lg border border-brass-300 bg-brass-300/20 px-3 py-2 text-sm text-wood-800">
                {aviso}
              </div>
            )}
            {erro && (
              <div className="mb-4 rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-800">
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
                <div>
                  <span className="mb-2 block text-sm font-medium text-wood-700">
                    Instrumento que leciona
                  </span>

                  <div className="relative">
                    <div className="overflow-hidden rounded-2xl">
                      <div
                        className="flex transition-transform duration-500 ease-out"
                        style={{ transform: `translateX(-${slide * 100}%)` }}
                      >
                        {INSTRUMENTOS.map((item) => {
                          const selecionado = escolhido === item.id;
                          return (
                            <div key={item.id} className="min-w-full px-1">
                              <button
                                type="button"
                                onClick={() => setEscolhido(item.id)}
                                className={`flex w-full flex-col items-center gap-3 rounded-2xl border-2 px-4 py-6 transition ${
                                  selecionado
                                    ? "border-brass-500 bg-wood-50"
                                    : "border-wood-200 bg-white hover:border-brass-400"
                                }`}
                              >
                                <span
                                  className={`flex h-16 w-16 items-center justify-center rounded-full border-2 font-serif text-2xl transition ${
                                    selecionado
                                      ? "border-brass-500 bg-brass-400/15 text-wood-800"
                                      : "border-wood-300 text-wood-500"
                                  }`}
                                >
                                  {item.sigla}
                                </span>
                                <span className="font-serif text-lg text-wood-800">
                                  {item.nome}
                                </span>
                                <span
                                  className={`text-xs font-medium ${
                                    selecionado ? "text-brass-600" : "text-wood-400"
                                  }`}
                                >
                                  {selecionado ? "Selecionado" : "Selecionar"}
                                </span>
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => setSlide((s) => Math.max(0, s - 1))}
                      disabled={slide === 0}
                      aria-label="Instrumento anterior"
                      className="absolute left-1 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full border border-wood-300 bg-white/90 text-lg text-wood-700 shadow transition hover:bg-wood-50 disabled:opacity-40"
                    >
                      ‹
                    </button>
                    <button
                      type="button"
                      onClick={() => setSlide((s) => Math.min(INSTRUMENTOS.length - 1, s + 1))}
                      disabled={slide === INSTRUMENTOS.length - 1}
                      aria-label="Próximo instrumento"
                      className="absolute right-1 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full border border-wood-300 bg-white/90 text-lg text-wood-700 shadow transition hover:bg-wood-50 disabled:opacity-40"
                    >
                      ›
                    </button>
                  </div>

                  <div className="mt-3 flex justify-center gap-2">
                    {INSTRUMENTOS.map((item, i) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setSlide(i)}
                        aria-label={`Ir para ${item.nome}`}
                        className={`h-2 rounded-full transition-all ${
                          i === slide ? "w-6 bg-brass-500" : "w-2 bg-wood-300 hover:bg-wood-400"
                        }`}
                      />
                    ))}
                  </div>

                  {escolhido === OUTRO && (
                    <input
                      value={instrumentoOutro}
                      onChange={(e) => setInstrumentoOutro(e.target.value)}
                      placeholder="Escreva o instrumento"
                      required
                      className="mt-3 w-full rounded-lg border border-wood-300 bg-white/80 px-3 py-2 text-sm text-wood-900 outline-none transition placeholder:text-wood-400 focus:border-brass-500 focus:ring-2 focus:ring-brass-300/50"
                    />
                  )}
                </div>
              )}

              <button
                type="submit"
                disabled={carregando}
                className="w-full rounded-lg bg-gradient-to-b from-wood-600 to-wood-800 px-4 py-2.5 text-sm font-semibold text-wood-50 shadow-sm transition hover:from-wood-500 hover:to-wood-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {carregando ? "Aguarde..." : modo === "login" ? "Entrar" : "Cadastrar"}
              </button>

              {modo === "login" && papel === "PROFESSOR" && (
                <button
                  type="button"
                  onClick={() => trocarModo("cadastro")}
                  className="w-full rounded-lg border border-wood-400 px-4 py-2.5 text-sm font-semibold text-wood-700 transition hover:bg-wood-50"
                >
                  Criar conta
                </button>
              )}

              {modo === "cadastro" && (
                <button
                  type="button"
                  onClick={() => trocarModo("login")}
                  className="w-full rounded-lg border border-wood-300 px-4 py-2.5 text-sm font-semibold text-wood-600 transition hover:bg-wood-50"
                >
                  Voltar para entrar
                </button>
              )}
            </form>

            {papel === "ALUNO" && (
              <p className="mt-4 text-center text-xs text-wood-400">
                O acesso do aluno é criado pelo professor. A senha chega por e-mail e
                deve ser trocada no primeiro acesso.
              </p>
            )}
          </div>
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
      <span className="mb-1 block text-sm font-medium text-wood-700">{label}</span>
      <input
        type={type}
        value={value}
        required={required}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        className="w-full rounded-lg border border-wood-300 bg-white/80 px-3 py-2 text-sm text-wood-900 outline-none transition placeholder:text-wood-400 focus:border-brass-500 focus:ring-2 focus:ring-brass-300/50"
      />
    </label>
  );
}
