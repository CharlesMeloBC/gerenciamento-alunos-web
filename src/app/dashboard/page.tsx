"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  api,
  clearToken,
  getToken,
  type Aluno,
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
    if (!getToken()) {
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
    setCarregandoAlunos(true);
    api<Aluno[]>("/alunos", { auth: true })
      .then(({ status, data }) => tratarAlunos(status, data))
      .catch(() => setErro("Falha de conexão com o servidor. Tente novamente."))
      .finally(() => setCarregandoAlunos(false));
  }

  async function abrirAluno(aluno: Aluno) {
    setSelecionado(aluno);
    setTarefas([]);
    setCarregandoTarefas(true);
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
        <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-slate-500">
            Alunos
          </h2>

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

          {!carregandoAlunos && !erro && alunos.length === 0 && (
            <p className="py-6 text-center text-sm text-slate-400">
              Nenhum aluno cadastrado ainda.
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
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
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
              <div className="mb-5 border-b border-slate-100 pb-4">
                <h2 className="text-lg font-bold text-slate-900">{selecionado.nome}</h2>
                <p className="text-sm text-slate-500">
                  {selecionado.email} · matrícula {selecionado.matricula}
                </p>
              </div>

              {carregandoTarefas && (
                <p className="py-6 text-center text-sm text-slate-400">
                  Carregando tarefas...
                </p>
              )}

              {!carregandoTarefas && tarefas.length === 0 && (
                <p className="py-6 text-center text-sm text-slate-400">
                  Este aluno não possui tarefas.
                </p>
              )}

              <ul className="space-y-3">
                {tarefas.map((tarefa) => (
                  <li
                    key={tarefa.id}
                    className="rounded-xl border border-slate-200 px-4 py-3"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <span className="font-medium text-slate-900">{tarefa.titulo}</span>
                      {tarefa.prazo && (
                        <span className="whitespace-nowrap rounded-full bg-amber-100 px-2 py-0.5 text-xs text-amber-700">
                          prazo {formatarData(tarefa.prazo)}
                        </span>
                      )}
                    </div>
                    {tarefa.descricao && (
                      <p className="mt-1 text-sm text-slate-600">{tarefa.descricao}</p>
                    )}
                    <p className="mt-1 text-xs text-slate-400">
                      criada em {formatarData(tarefa.criadoEm)}
                    </p>
                  </li>
                ))}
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
