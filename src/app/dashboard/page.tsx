"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  api,
  clearToken,
  getPapel,
  getToken,
  type Aluno,
  type ApiErro,
  type Dificuldade,
  type StatusTarefa,
  type Tarefa,
} from "@/lib/api";

export default function DashboardPage() {
  const router = useRouter();
  const [alunos, setAlunos] = useState<Aluno[]>([]);
  const [carregandoAlunos, setCarregandoAlunos] = useState(true);
  const [erro, setErro] = useState<string | null>(null);

  const [selecionado, setSelecionado] = useState<Aluno | null>(null);
  const [tarefas, setTarefas] = useState<Tarefa[]>([]);
  const [carregandoTarefas, setCarregandoTarefas] = useState(false);
  const [salvandoStatusId, setSalvandoStatusId] = useState<string | null>(null);
  const [filtroStatus, setFiltroStatus] = useState<"TODAS" | StatusTarefa>("TODAS");

  // Formulário de novo aluno.
  const [mostrarFormAluno, setMostrarFormAluno] = useState(false);
  const [novoAluno, setNovoAluno] = useState({
    nome: "",
    email: "",
    senha: "",
    matricula: "",
  });
  const [salvandoAluno, setSalvandoAluno] = useState(false);
  const [erroAluno, setErroAluno] = useState<string | null>(null);

  // Formulário de nova tarefa.
  const [mostrarFormTarefa, setMostrarFormTarefa] = useState(false);
  const [novaTarefa, setNovaTarefa] = useState({ titulo: "", descricao: "", prazo: "" });
  const [salvandoTarefa, setSalvandoTarefa] = useState(false);
  const [erroTarefa, setErroTarefa] = useState<string | null>(null);

  const sair = useCallback(() => {
    clearToken();
    router.replace("/login");
  }, [router]);

  const tratarAlunos = useCallback(
    (status: number, data: Aluno[]) => {
      if (status === 401) {
        sair();
        return;
      }
      if (status === 200) {
        setAlunos(data);
        setErro(null);
      } else {
        setErro("Não foi possível carregar os alunos.");
      }
    },
    [sair],
  );

  // Busca alunos ao entrar no painel. Os setState ficam em callbacks
  // assíncronos para não disparar renders em cascata dentro do efeito.
  useEffect(() => {
    if (!getToken() || getPapel() !== "PROFESSOR") {
      router.replace("/login");
      return;
    }
    let cancelado = false;
    api<Aluno[]>("/alunos", { auth: true })
      .then(({ status, data }) => {
        if (!cancelado) tratarAlunos(status, data);
      })
      .catch(() => {
        if (!cancelado) setErro("Falha de conexão com o servidor. Tente novamente.");
      })
      .finally(() => {
        if (!cancelado) setCarregandoAlunos(false);
      });
    return () => {
      cancelado = true;
    };
  }, [router, tratarAlunos]);

  function atualizar() {
    carregarSilencioso();
  }

  // Recarrega a lista sem alternar o estado de "carregando".
  function carregarSilencioso() {
    api<Aluno[]>("/alunos", { auth: true })
      .then(({ status, data }) => tratarAlunos(status, data))
      .catch(() => setErro("Falha de conexão com o servidor. Tente novamente."));
  }

  async function abrirAluno(aluno: Aluno) {
    setSelecionado(aluno);
    setTarefas([]);
    setCarregandoTarefas(true);
    setMostrarFormTarefa(false);
    setNovaTarefa({ titulo: "", descricao: "", prazo: "" });
    setErroTarefa(null);
    setFiltroStatus("TODAS");
    try {
      const { status, data } = await api<{ aluno: Aluno; tarefas: Tarefa[] }>(
        `/alunos/${aluno.id}/tarefas`,
        { auth: true },
      );
      if (status === 200) {
        setTarefas(data.tarefas);
      }
    } finally {
      setCarregandoTarefas(false);
    }
  }

  async function criarAluno(e: React.FormEvent) {
    e.preventDefault();
    setSalvandoAluno(true);
    setErroAluno(null);
    try {
      const { status, data } = await api<Aluno & ApiErro>("/alunos", {
        method: "POST",
        auth: true,
        body: {
          nome: novoAluno.nome.trim(),
          email: novoAluno.email.trim(),
          senha: novoAluno.senha,
          matricula: novoAluno.matricula.trim(),
        },
      });

      if (status === 201) {
        setNovoAluno({ nome: "", email: "", senha: "", matricula: "" });
        setMostrarFormAluno(false);
        carregarSilencioso();
        setSelecionado(data);
        setTarefas([]);
        return;
      }

      setErroAluno(data.erro ?? "Não foi possível cadastrar o aluno.");
    } catch {
      setErroAluno("Falha de conexão com o servidor. Tente novamente.");
    } finally {
      setSalvandoAluno(false);
    }
  }

  async function criarTarefa(e: React.FormEvent) {
    e.preventDefault();
    if (!selecionado) return;
    setSalvandoTarefa(true);
    setErroTarefa(null);
    try {
      const { status, data } = await api<Tarefa & ApiErro>("/tarefas", {
        method: "POST",
        auth: true,
        body: {
          titulo: novaTarefa.titulo.trim(),
          descricao: novaTarefa.descricao.trim() || undefined,
          prazo: novaTarefa.prazo || undefined,
          alunoId: selecionado.id,
        },
      });

      if (status === 201) {
        setNovaTarefa({ titulo: "", descricao: "", prazo: "" });
        setMostrarFormTarefa(false);
        await abrirAluno(selecionado);
        carregarSilencioso();
        return;
      }

      setErroTarefa(data.erro ?? "Não foi possível criar a tarefa.");
    } catch {
      setErroTarefa("Falha de conexão com o servidor. Tente novamente.");
    } finally {
      setSalvandoTarefa(false);
    }
  }

  async function alterarStatus(tarefa: Tarefa, novoStatus: StatusTarefa) {
    setSalvandoStatusId(tarefa.id);
    try {
      const { status, data } = await api<Tarefa & ApiErro>(`/tarefas/${tarefa.id}`, {
        method: "PATCH",
        auth: true,
        body: { status: novoStatus },
      });
      if (status === 200) {
        setTarefas((prev) => prev.map((t) => (t.id === tarefa.id ? data : t)));
      }
    } finally {
      setSalvandoStatusId(null);
    }
  }

  const tarefasFiltradas =
    filtroStatus === "TODAS" ? tarefas : tarefas.filter((t) => t.status === filtroStatus);

  return (
    <div className="flex flex-1 flex-col">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-white px-6 py-4">
        <div>
          <h1 className="text-lg font-bold text-slate-900">Painel de Alunos</h1>
          <p className="text-xs text-slate-500">
            {carregandoAlunos
              ? "Carregando..."
              : `${alunos.length} aluno(s) cadastrado(s)`}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={atualizar}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-50"
          >
            Atualizar
          </button>
          <button
            onClick={sair}
            className="rounded-lg bg-slate-900 px-3 py-2 text-sm font-medium text-white transition hover:bg-slate-700"
          >
            Sair
          </button>
        </div>
      </header>

      <main className="grid flex-1 gap-6 p-6 lg:grid-cols-[minmax(280px,380px)_1fr]">
        {/* Lista de alunos */}
        <section className="h-fit rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">
              Alunos
            </h2>
            <button
              onClick={() => {
                setMostrarFormAluno((v) => !v);
                setErroAluno(null);
              }}
              className="rounded-lg bg-sky-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-sky-700"
            >
              {mostrarFormAluno ? "Cancelar" : "+ Novo aluno"}
            </button>
          </div>

          {mostrarFormAluno && (
            <form
              onSubmit={criarAluno}
              className="mb-4 space-y-2 rounded-xl border border-sky-200 bg-sky-50 p-3"
            >
              {erroAluno && (
                <p className="rounded-lg bg-red-100 px-2 py-1 text-xs text-red-700">
                  {erroAluno}
                </p>
              )}
              <input
                value={novoAluno.nome}
                onChange={(e) => setNovoAluno({ ...novoAluno, nome: e.target.value })}
                placeholder="Nome"
                required
                className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm outline-none focus:border-sky-500"
              />
              <input
                type="email"
                value={novoAluno.email}
                onChange={(e) => setNovoAluno({ ...novoAluno, email: e.target.value })}
                placeholder="Email"
                required
                className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm outline-none focus:border-sky-500"
              />
              <input
                value={novoAluno.matricula}
                onChange={(e) => setNovoAluno({ ...novoAluno, matricula: e.target.value })}
                placeholder="Matrícula"
                required
                className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm outline-none focus:border-sky-500"
              />
              <input
                type="password"
                value={novoAluno.senha}
                onChange={(e) => setNovoAluno({ ...novoAluno, senha: e.target.value })}
                placeholder="Senha de acesso do aluno (mín. 6)"
                required
                minLength={6}
                className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm outline-none focus:border-sky-500"
              />
              <p className="text-xs text-slate-500">
                O aluno usará o email e esta senha para entrar no portal.
              </p>
              <button
                type="submit"
                disabled={salvandoAluno}
                className="w-full rounded-lg bg-sky-600 px-3 py-2 text-sm font-semibold text-white transition hover:bg-sky-700 disabled:opacity-60"
              >
                {salvandoAluno ? "Salvando..." : "Salvar aluno"}
              </button>
            </form>
          )}

          {carregandoAlunos && (
            <div className="py-6 text-center text-sm text-slate-400">
              Carregando alunos...
              <span className="mt-1 block text-xs text-slate-400">
                (a primeira requisição pode demorar — servidor gratuito)
              </span>
            </div>
          )}

          {!carregandoAlunos && erro && (
            <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{erro}</p>
          )}

          {!carregandoAlunos && !erro && alunos.length === 0 && !mostrarFormAluno && (
            <p className="py-6 text-center text-sm text-slate-400">
              Nenhum aluno cadastrado ainda. Use &ldquo;+ Novo aluno&rdquo;.
            </p>
          )}

          <ul className="space-y-2">
            {alunos.map((aluno) => {
              const ativo = selecionado?.id === aluno.id;
              return (
                <li key={aluno.id}>
                  <button
                    onClick={() => abrirAluno(aluno)}
                    className={`w-full rounded-xl border px-4 py-3 text-left transition ${
                      ativo
                        ? "border-sky-500 bg-sky-50"
                        : "border-slate-200 hover:border-sky-300 hover:bg-slate-50"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium text-slate-900">{aluno.nome}</span>
                      <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600">
                        {aluno._count?.tarefas ?? 0} tarefa(s)
                      </span>
                    </div>
                    <span className="mt-0.5 block text-xs text-slate-500">
                      {aluno.email} · mat. {aluno.matricula}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>

        {/* Tarefas do aluno selecionado */}
        <section className="h-fit rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          {!selecionado && (
            <div className="flex h-full min-h-[240px] flex-col items-center justify-center text-center">
              <p className="text-sm font-medium text-slate-500">Selecione um aluno</p>
              <p className="mt-1 text-xs text-slate-400">
                Clique em um aluno à esquerda para ver as tarefas dele.
              </p>
            </div>
          )}

          {selecionado && (
            <>
              <div className="mb-5 flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
                <div>
                  <h2 className="text-lg font-bold text-slate-900">{selecionado.nome}</h2>
                  <p className="text-sm text-slate-500">
                    {selecionado.email} · matrícula {selecionado.matricula}
                  </p>
                </div>
                <button
                  onClick={() => {
                    setMostrarFormTarefa((v) => !v);
                    setErroTarefa(null);
                  }}
                  className="rounded-lg bg-sky-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-sky-700"
                >
                  {mostrarFormTarefa ? "Cancelar" : "+ Nova tarefa"}
                </button>
              </div>

              {mostrarFormTarefa && (
                <form
                  onSubmit={criarTarefa}
                  className="mb-5 space-y-2 rounded-xl border border-sky-200 bg-sky-50 p-3"
                >
                  {erroTarefa && (
                    <p className="rounded-lg bg-red-100 px-2 py-1 text-xs text-red-700">
                      {erroTarefa}
                    </p>
                  )}
                  <input
                    value={novaTarefa.titulo}
                    onChange={(e) => setNovaTarefa({ ...novaTarefa, titulo: e.target.value })}
                    placeholder="Título da tarefa"
                    required
                    className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm outline-none focus:border-sky-500"
                  />
                  <input
                    value={novaTarefa.descricao}
                    onChange={(e) =>
                      setNovaTarefa({ ...novaTarefa, descricao: e.target.value })
                    }
                    placeholder="Descrição (opcional)"
                    className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm outline-none focus:border-sky-500"
                  />
                  <input
                    type="date"
                    value={novaTarefa.prazo}
                    onChange={(e) => setNovaTarefa({ ...novaTarefa, prazo: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm outline-none focus:border-sky-500"
                  />
                  <button
                    type="submit"
                    disabled={salvandoTarefa}
                    className="w-full rounded-lg bg-sky-600 px-3 py-2 text-sm font-semibold text-white transition hover:bg-sky-700 disabled:opacity-60"
                  >
                    {salvandoTarefa ? "Salvando..." : "Salvar tarefa"}
                  </button>
                </form>
              )}

              {carregandoTarefas && (
                <p className="py-6 text-center text-sm text-slate-400">
                  Carregando tarefas...
                </p>
              )}

              {!carregandoTarefas && tarefas.length > 0 && (
                <div className="mb-4 flex flex-wrap items-center gap-2">
                  <span className="text-xs font-medium text-slate-500">Filtrar:</span>
                  {FILTROS.map((f) => {
                    const ativo = filtroStatus === f.valor;
                    const total =
                      f.valor === "TODAS"
                        ? tarefas.length
                        : tarefas.filter((t) => t.status === f.valor).length;
                    return (
                      <button
                        key={f.valor}
                        onClick={() => setFiltroStatus(f.valor)}
                        className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                          ativo
                            ? "bg-sky-600 text-white"
                            : "border border-slate-300 text-slate-600 hover:bg-slate-50"
                        }`}
                      >
                        {f.rotulo} ({total})
                      </button>
                    );
                  })}
                </div>
              )}

              {!carregandoTarefas && tarefas.length === 0 && !mostrarFormTarefa && (
                <p className="py-6 text-center text-sm text-slate-400">
                  Este aluno não possui tarefas. Use &ldquo;+ Nova tarefa&rdquo;.
                </p>
              )}

              {!carregandoTarefas && tarefas.length > 0 && tarefasFiltradas.length === 0 && (
                <p className="py-6 text-center text-sm text-slate-400">
                  Nenhuma tarefa com este status.
                </p>
              )}

              <ul className="space-y-3">
                {tarefasFiltradas.map((tarefa) => {
                  const completa = tarefa.status === "COMPLETA";
                  const salvando = salvandoStatusId === tarefa.id;
                  return (
                    <li
                      key={tarefa.id}
                      className={`rounded-xl border px-4 py-3 ${
                        completa ? "border-emerald-200 bg-emerald-50/40" : "border-slate-200"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <span
                          className={`font-medium ${
                            completa ? "text-slate-500 line-through" : "text-slate-900"
                          }`}
                        >
                          {tarefa.titulo}
                        </span>
                        <div className="flex flex-wrap items-center justify-end gap-2">
                          {tarefa.prazo && (
                            <span className="whitespace-nowrap rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600">
                              prazo {formatarData(tarefa.prazo)}
                            </span>
                          )}
                          {tarefa.dificuldade && (
                            <span
                              className={`whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ${corDificuldade(
                                tarefa.dificuldade,
                              )}`}
                            >
                              {rotuloDificuldade(tarefa.dificuldade)}
                            </span>
                          )}
                          <span
                            className={`whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ${corStatus(
                              tarefa.status,
                            )}`}
                          >
                            {rotuloStatus(tarefa.status)}
                          </span>
                        </div>
                      </div>
                      {tarefa.descricao && (
                        <p className="mt-1 text-sm text-slate-600">{tarefa.descricao}</p>
                      )}

                      <div className="mt-3">
                        <div className="mb-1 flex items-center justify-between text-xs">
                          <span className="text-slate-500">Progresso do aluno</span>
                          <span className="font-semibold text-slate-700">
                            {tarefa.progresso}%
                          </span>
                        </div>
                        <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                          <div
                            className="h-full rounded-full bg-sky-500"
                            style={{ width: `${tarefa.progresso}%` }}
                          />
                        </div>
                      </div>

                      {tarefa.duvida && (
                        <div className="mt-3 rounded-lg border border-sky-200 bg-sky-50 px-3 py-2">
                          <p className="text-xs font-semibold text-sky-800">Dúvida do aluno</p>
                          <p className="mt-0.5 text-sm text-sky-900">{tarefa.duvida}</p>
                        </div>
                      )}

                      <div className="mt-3 flex items-center justify-between gap-3">
                        <p className="text-xs text-slate-400">
                          criada em {formatarData(tarefa.criadoEm)}
                        </p>
                        <button
                          onClick={() =>
                            alterarStatus(tarefa, completa ? "EM_PROGRESSO" : "COMPLETA")
                          }
                          disabled={salvando}
                          className={`rounded-lg px-3 py-1 text-xs font-semibold transition disabled:opacity-60 ${
                            completa
                              ? "border border-slate-300 text-slate-600 hover:bg-slate-50"
                              : "bg-emerald-600 text-white hover:bg-emerald-700"
                          }`}
                        >
                          {salvando ? "Salvando..." : completa ? "Reabrir" : "Concluir"}
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </>
          )}
        </section>
      </main>
    </div>
  );
}

function formatarData(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("pt-BR");
}

function rotuloStatus(status: StatusTarefa): string {
  if (status === "COMPLETA") return "Concluída";
  if (status === "EM_PROGRESSO") return "Em progresso";
  return "Definida";
}

function corStatus(status: StatusTarefa): string {
  if (status === "COMPLETA") return "bg-emerald-100 text-emerald-700";
  if (status === "EM_PROGRESSO") return "bg-amber-100 text-amber-700";
  return "bg-slate-100 text-slate-600";
}

function rotuloDificuldade(dificuldade: Dificuldade): string {
  if (dificuldade === "DIFICIL") return "Difícil";
  if (dificuldade === "MEDIA") return "Média";
  return "Fácil";
}

function corDificuldade(dificuldade: Dificuldade): string {
  if (dificuldade === "DIFICIL") return "bg-rose-100 text-rose-700";
  if (dificuldade === "MEDIA") return "bg-amber-100 text-amber-700";
  return "bg-emerald-100 text-emerald-700";
}

const FILTROS: { valor: "TODAS" | StatusTarefa; rotulo: string }[] = [
  { valor: "TODAS", rotulo: "Todas" },
  { valor: "DEFINIDA", rotulo: "Definidas" },
  { valor: "EM_PROGRESSO", rotulo: "Em progresso" },
  { valor: "COMPLETA", rotulo: "Concluídas" },
];
