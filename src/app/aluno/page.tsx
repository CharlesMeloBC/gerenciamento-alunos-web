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

export default function PortalAlunoPage() {
  const router = useRouter();
  const [aluno, setAluno] = useState<Aluno | null>(null);
  const [tarefas, setTarefas] = useState<Tarefa[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);
  const [filtro, setFiltro] = useState<"TODAS" | StatusTarefa>("TODAS");

  const sair = useCallback(() => {
    clearToken();
    router.replace("/login");
  }, [router]);

  useEffect(() => {
    if (!getToken() || getPapel() !== "ALUNO") {
      router.replace("/login");
      return;
    }

    let cancelado = false;
    async function carregar() {
      try {
        const [perfil, lista] = await Promise.all([
          api<Aluno & ApiErro>("/portal/perfil", { auth: true }),
          api<Tarefa[] & ApiErro>("/portal/tarefas", { auth: true }),
        ]);
        if (cancelado) return;
        if (perfil.status === 401 || perfil.status === 403) {
          sair();
          return;
        }
        if (perfil.status === 200) setAluno(perfil.data);
        if (lista.status === 200) setTarefas(lista.data);
        else setErro("Não foi possível carregar suas tarefas.");
      } catch {
        if (!cancelado) setErro("Falha de conexão com o servidor. Tente novamente.");
      } finally {
        if (!cancelado) setCarregando(false);
      }
    }
    carregar();
    return () => {
      cancelado = true;
    };
  }, [router, sair]);

  async function salvarTarefa(
    id: string,
    dados: {
      status: StatusTarefa;
      progresso: number;
      dificuldade: Dificuldade | null;
      duvida: string | null;
    },
  ) {
    const { status, data } = await api<Tarefa & ApiErro>(`/portal/tarefas/${id}`, {
      method: "PATCH",
      auth: true,
      body: dados,
    });
    if (status !== 200) {
      throw new Error(data.erro ?? "Não foi possível salvar.");
    }
    setTarefas((prev) => prev.map((t) => (t.id === id ? data : t)));
  }

  const tarefasFiltradas =
    filtro === "TODAS" ? tarefas : tarefas.filter((t) => t.status === filtro);

  return (
    <div className="flex flex-1 flex-col">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-white px-6 py-4">
        <div>
          <h1 className="text-lg font-bold text-slate-900">Minhas Tarefas</h1>
          <p className="text-xs text-slate-500">
            {aluno ? `${aluno.nome} · mat. ${aluno.matricula}` : "Portal do aluno"}
          </p>
        </div>
        <button
          onClick={sair}
          className="rounded-lg bg-slate-900 px-3 py-2 text-sm font-medium text-white transition hover:bg-slate-700"
        >
          Sair
        </button>
      </header>

      <main className="flex-1 p-6">
        {carregando && (
          <div className="py-10 text-center text-sm text-slate-400">
            Carregando suas tarefas...
            <span className="mt-1 block text-xs">
              (a primeira requisição pode demorar — servidor gratuito)
            </span>
          </div>
        )}

        {!carregando && erro && (
          <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{erro}</p>
        )}

        {!carregando && !erro && (
          <>
            <div className="mb-5 flex flex-wrap items-center gap-2">
              <span className="text-xs font-medium text-slate-500">Filtrar:</span>
              {FILTROS.map((f) => {
                const total =
                  f.valor === "TODAS"
                    ? tarefas.length
                    : tarefas.filter((t) => t.status === f.valor).length;
                return (
                  <button
                    key={f.valor}
                    onClick={() => setFiltro(f.valor)}
                    className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                      filtro === f.valor
                        ? "bg-sky-600 text-white"
                        : "border border-slate-300 text-slate-600 hover:bg-slate-50"
                    }`}
                  >
                    {f.rotulo} ({total})
                  </button>
                );
              })}
            </div>

            {tarefas.length === 0 && (
              <p className="rounded-2xl border border-slate-200 bg-white py-10 text-center text-sm text-slate-400">
                Você ainda não tem tarefas. Assim que o professor criar, elas aparecem aqui.
              </p>
            )}

            {tarefas.length > 0 && tarefasFiltradas.length === 0 && (
              <p className="rounded-2xl border border-slate-200 bg-white py-10 text-center text-sm text-slate-400">
                Nenhuma tarefa com este status.
              </p>
            )}

            <div className="grid gap-4 md:grid-cols-2">
              {tarefasFiltradas.map((tarefa) => (
                <CartaoTarefa key={tarefa.id} tarefa={tarefa} onSalvar={salvarTarefa} />
              ))}
            </div>
          </>
        )}
      </main>
    </div>
  );
}

function CartaoTarefa({
  tarefa,
  onSalvar,
}: {
  tarefa: Tarefa;
  onSalvar: (
    id: string,
    dados: {
      status: StatusTarefa;
      progresso: number;
      dificuldade: Dificuldade | null;
      duvida: string | null;
    },
  ) => Promise<void>;
}) {
  const [status, setStatus] = useState<StatusTarefa>(tarefa.status);
  const [progresso, setProgresso] = useState(tarefa.progresso);
  const [dificuldade, setDificuldade] = useState<Dificuldade | "">(tarefa.dificuldade ?? "");
  const [duvida, setDuvida] = useState(tarefa.duvida ?? "");
  const [salvando, setSalvando] = useState(false);
  const [mensagem, setMensagem] = useState<string | null>(null);

  // Sincroniza os campos quando a tarefa é atualizada externamente.
  // Ajuste durante a renderização (padrão do React) em vez de useEffect.
  const [tarefaAnterior, setTarefaAnterior] = useState(tarefa);
  if (tarefaAnterior !== tarefa) {
    setTarefaAnterior(tarefa);
    setStatus(tarefa.status);
    setProgresso(tarefa.progresso);
    setDificuldade(tarefa.dificuldade ?? "");
    setDuvida(tarefa.duvida ?? "");
  }

  async function salvar() {
    setSalvando(true);
    setMensagem(null);
    try {
      await onSalvar(tarefa.id, {
        status,
        progresso,
        dificuldade: dificuldade === "" ? null : dificuldade,
        duvida: duvida.trim() === "" ? null : duvida.trim(),
      });
      setMensagem("Alterações salvas!");
    } catch {
      setMensagem("Não foi possível salvar. Tente novamente.");
    } finally {
      setSalvando(false);
    }
  }

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="mb-3 flex items-start justify-between gap-3">
        <div>
          <h2 className="font-semibold text-slate-900">{tarefa.titulo}</h2>
          {tarefa.descricao && (
            <p className="mt-1 text-sm text-slate-600">{tarefa.descricao}</p>
          )}
          {tarefa.prazo && (
            <p className="mt-1 text-xs text-amber-700">
              prazo: {formatarData(tarefa.prazo)}
            </p>
          )}
        </div>
        <span
          className={`whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ${corStatus(status)}`}
        >
          {rotuloStatus(status)}
        </span>
      </div>

      <div className="space-y-3">
        <label className="block">
          <span className="mb-1 block text-xs font-medium text-slate-500">Status</span>
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value as StatusTarefa)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-sky-500"
          >
            <option value="DEFINIDA">Definida</option>
            <option value="EM_PROGRESSO">Em progresso</option>
            <option value="COMPLETA">Concluída</option>
          </select>
        </label>

        <div>
          <div className="mb-1 flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Conclusão</span>
            <span className="text-xs font-semibold text-sky-700">{progresso}%</span>
          </div>
          <input
            type="range"
            min={0}
            max={100}
            step={5}
            value={progresso}
            onChange={(e) => setProgresso(Number(e.target.value))}
            className="w-full accent-sky-600"
          />
        </div>

        <label className="block">
          <span className="mb-1 block text-xs font-medium text-slate-500">
            Dificuldade (opcional)
          </span>
          <select
            value={dificuldade}
            onChange={(e) => setDificuldade(e.target.value as Dificuldade | "")}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-sky-500"
          >
            <option value="">Não informada</option>
            <option value="FACIL">Fácil</option>
            <option value="MEDIA">Média</option>
            <option value="DIFICIL">Difícil</option>
          </select>
        </label>

        <label className="block">
          <span className="mb-1 block text-xs font-medium text-slate-500">
            Dúvida / pedido de explicação (opcional)
          </span>
          <textarea
            value={duvida}
            onChange={(e) => setDuvida(e.target.value)}
            rows={3}
            placeholder="Ex.: não entendi a questão 3, pode explicar melhor?"
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-sky-500"
          />
        </label>

        <div className="flex items-center gap-3">
          <button
            onClick={salvar}
            disabled={salvando}
            className="rounded-lg bg-sky-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-sky-700 disabled:opacity-60"
          >
            {salvando ? "Salvando..." : "Salvar"}
          </button>
          {mensagem && <span className="text-xs text-slate-500">{mensagem}</span>}
        </div>
      </div>
    </section>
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

const FILTROS: { valor: "TODAS" | StatusTarefa; rotulo: string }[] = [
  { valor: "TODAS", rotulo: "Todas" },
  { valor: "DEFINIDA", rotulo: "Definidas" },
  { valor: "EM_PROGRESSO", rotulo: "Em progresso" },
  { valor: "COMPLETA", rotulo: "Concluídas" },
];
