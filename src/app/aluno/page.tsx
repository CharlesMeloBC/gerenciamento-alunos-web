"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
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
  const [trocandoSenha, setTrocandoSenha] = useState(false);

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
      <header className="wood-panel flex flex-wrap items-center justify-between gap-3 px-6 py-4 text-wood-50 shadow-sm">
        <div>
          <h1 className="font-serif text-lg font-bold text-wood-50">Minhas Tarefas</h1>
          <p className="text-xs text-wood-200">
            {aluno ? `${aluno.nome} · mat. ${aluno.matricula}` : "Portal do aluno"}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {aluno && !aluno.deveTrocarSenha && (
            <button
              onClick={() => setTrocandoSenha(true)}
              className="rounded-lg border border-wood-300/60 px-3 py-2 text-sm font-medium text-wood-100 transition hover:bg-white/10"
            >
              Trocar senha
            </button>
          )}
          <button
            onClick={sair}
            className="rounded-lg bg-brass-500 px-3 py-2 text-sm font-semibold text-wood-900 transition hover:bg-brass-400"
          >
            Sair
          </button>
        </div>
      </header>

      <main className="flex-1 p-6">
        {aluno?.deveTrocarSenha ? (
          <TrocarSenha
            primeiroAcesso
            onConcluido={() =>
              setAluno((atual) => (atual ? { ...atual, deveTrocarSenha: false } : atual))
            }
          />
        ) : (
          <>
            {carregando && (
              <div className="py-10 text-center text-sm text-wood-400">
                Carregando suas tarefas...
                <span className="mt-1 block text-xs">
                  (a primeira requisição pode demorar — servidor gratuito)
                </span>
              </div>
            )}

            {!carregando && erro && (
              <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">{erro}</p>
            )}

            {!carregando && !erro && (
              <>
                <div className="mb-5 flex flex-wrap items-center gap-2">
                  <span className="text-xs font-medium text-wood-500">Filtrar:</span>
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
                            ? "bg-gradient-to-b from-wood-600 to-wood-800 text-wood-50"
                            : "border border-wood-300 text-wood-600 hover:bg-wood-50"
                        }`}
                      >
                        {f.rotulo} ({total})
                      </button>
                    );
                  })}
                </div>

                {tarefas.length === 0 && (
                  <p className="parchment rounded-2xl border border-wood-200 py-10 text-center text-sm text-wood-400">
                    Você ainda não tem tarefas. Assim que o professor criar, elas aparecem
                    aqui.
                  </p>
                )}

                {tarefas.length > 0 && tarefasFiltradas.length === 0 && (
                  <p className="parchment rounded-2xl border border-wood-200 py-10 text-center text-sm text-wood-400">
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
          </>
        )}
      </main>

      {trocandoSenha && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-wood-900/50 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md">
            <TrocarSenha
              onConcluido={() => setTrocandoSenha(false)}
              onCancelar={() => setTrocandoSenha(false)}
            />
          </div>
        </div>
      )}
    </div>
  );
}

function TrocarSenha({
  primeiroAcesso = false,
  onConcluido,
  onCancelar,
}: {
  primeiroAcesso?: boolean;
  onConcluido: () => void;
  onCancelar?: () => void;
}) {
  const [senhaAtual, setSenhaAtual] = useState("");
  const [novaSenha, setNovaSenha] = useState("");
  const [confirmacao, setConfirmacao] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);

  async function enviar(evento: FormEvent) {
    evento.preventDefault();
    setErro(null);

    if (novaSenha.length < 6) {
      setErro("A nova senha deve ter no mínimo 6 caracteres.");
      return;
    }
    if (novaSenha !== confirmacao) {
      setErro("A confirmação não confere com a nova senha.");
      return;
    }

    setSalvando(true);
    try {
      // No primeiro acesso não há senha atual a informar; nas trocas voluntárias, sim.
      const { status, data } = await api<{ ok?: boolean } & ApiErro>("/portal/senha", {
        method: "PATCH",
        auth: true,
        body: primeiroAcesso ? { novaSenha } : { senhaAtual, novaSenha },
      });
      if (status === 200) {
        onConcluido();
        return;
      }
      setErro(data.erro ?? "Não foi possível alterar a senha.");
    } catch {
      setErro("Falha de conexão com o servidor. Tente novamente.");
    } finally {
      setSalvando(false);
    }
  }

  return (
    <section className="parchment mx-auto w-full max-w-md rounded-2xl border border-wood-200 p-6 shadow-sm">
      <h2 className="font-serif text-base font-semibold text-wood-900">
        {primeiroAcesso ? "Defina sua nova senha" : "Trocar senha"}
      </h2>
      <p className="mt-1 text-xs text-wood-500">
        {primeiroAcesso
          ? "Você entrou com a senha temporária enviada por e-mail. Por segurança, defina uma nova senha para continuar."
          : "Informe a senha atual e escolha uma nova senha."}
      </p>

      <form onSubmit={enviar} className="mt-4 space-y-3">
        {erro && (
          <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">{erro}</p>
        )}

        {!primeiroAcesso && (
          <Campo
            rotulo="Senha atual"
            tipo="password"
            autoComplete="current-password"
            valor={senhaAtual}
            onMudar={setSenhaAtual}
            placeholder="a senha atual"
          />
        )}
        <Campo
          rotulo="Nova senha"
          tipo="password"
          autoComplete="new-password"
          valor={novaSenha}
          onMudar={setNovaSenha}
          placeholder="mínimo 6 caracteres"
        />
        <Campo
          rotulo="Confirmar nova senha"
          tipo="password"
          autoComplete="new-password"
          valor={confirmacao}
          onMudar={setConfirmacao}
          placeholder="repita a nova senha"
        />

        <div className="flex gap-2 pt-1">
          <button
            type="submit"
            disabled={salvando}
            className="flex-1 rounded-lg bg-gradient-to-b from-wood-600 to-wood-800 px-4 py-2 text-sm font-semibold text-wood-50 transition hover:from-wood-500 hover:to-wood-700 disabled:opacity-60"
          >
            {salvando ? "Salvando..." : "Salvar nova senha"}
          </button>
          {!primeiroAcesso && onCancelar && (
            <button
              type="button"
              onClick={onCancelar}
              className="rounded-lg border border-wood-300 px-4 py-2 text-sm font-semibold text-wood-600 transition hover:bg-wood-50"
            >
              Cancelar
            </button>
          )}
        </div>
      </form>
    </section>
  );
}

function Campo({
  rotulo,
  valor,
  onMudar,
  tipo = "text",
  autoComplete,
  placeholder,
}: {
  rotulo: string;
  valor: string;
  onMudar: (valor: string) => void;
  tipo?: string;
  autoComplete?: string;
  placeholder?: string;
}) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs font-medium text-wood-600">{rotulo}</span>
      <input
        type={tipo}
        value={valor}
        onChange={(e) => onMudar(e.target.value)}
        autoComplete={autoComplete}
        placeholder={placeholder}
        required
        className="w-full rounded-lg border border-wood-300 bg-white/80 px-3 py-2 text-sm text-wood-900 outline-none transition placeholder:text-wood-400 focus:border-brass-500"
      />
    </label>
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
    <section className="parchment rounded-2xl border border-wood-200 p-5 shadow-sm">
      <div className="mb-3 flex items-start justify-between gap-3">
        <div>
          <h2 className="font-serif text-base font-semibold text-wood-900">
            {tarefa.titulo}
          </h2>
          {tarefa.descricao && <p className="mt-1 text-sm text-wood-600">{tarefa.descricao}</p>}
          {tarefa.prazo && (
            <p className="mt-1 text-xs font-medium text-brass-600">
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
          <span className="mb-1 block text-xs font-medium text-wood-600">Status</span>
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value as StatusTarefa)}
            className="w-full rounded-lg border border-wood-300 bg-white/80 px-3 py-2 text-sm text-wood-900 outline-none transition focus:border-brass-500"
          >
            <option value="DEFINIDA">Definida</option>
            <option value="EM_PROGRESSO">Em progresso</option>
            <option value="COMPLETA">Concluída</option>
          </select>
        </label>

        <div>
          <div className="mb-1 flex items-center justify-between">
            <span className="text-xs font-medium text-wood-600">Conclusão</span>
            <span className="text-xs font-semibold text-brass-600">{progresso}%</span>
          </div>
          <input
            type="range"
            min={0}
            max={100}
            step={5}
            value={progresso}
            onChange={(e) => setProgresso(Number(e.target.value))}
            className="w-full accent-brass-500"
          />
        </div>

        <label className="block">
          <span className="mb-1 block text-xs font-medium text-wood-600">
            Dificuldade (opcional)
          </span>
          <select
            value={dificuldade}
            onChange={(e) => setDificuldade(e.target.value as Dificuldade | "")}
            className="w-full rounded-lg border border-wood-300 bg-white/80 px-3 py-2 text-sm text-wood-900 outline-none transition focus:border-brass-500"
          >
            <option value="">Não informada</option>
            <option value="FACIL">Fácil</option>
            <option value="MEDIA">Média</option>
            <option value="DIFICIL">Difícil</option>
          </select>
        </label>

        <label className="block">
          <span className="mb-1 block text-xs font-medium text-wood-600">
            Dúvida / pedido de explicação (opcional)
          </span>
          <textarea
            value={duvida}
            onChange={(e) => setDuvida(e.target.value)}
            rows={3}
            placeholder="Ex.: não entendi a questão 3, pode explicar melhor?"
            className="w-full rounded-lg border border-wood-300 bg-white/80 px-3 py-2 text-sm text-wood-900 outline-none transition placeholder:text-wood-400 focus:border-brass-500"
          />
        </label>

        <div className="flex items-center gap-3">
          <button
            onClick={salvar}
            disabled={salvando}
            className="rounded-lg bg-gradient-to-b from-wood-600 to-wood-800 px-4 py-2 text-sm font-semibold text-wood-50 transition hover:from-wood-500 hover:to-wood-700 disabled:opacity-60"
          >
            {salvando ? "Salvando..." : "Salvar"}
          </button>
          {mensagem && <span className="text-xs text-wood-500">{mensagem}</span>}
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
  if (status === "COMPLETA") return "bg-emerald-100 text-emerald-800";
  if (status === "EM_PROGRESSO") return "bg-amber-100 text-amber-800";
  return "bg-wood-100 text-wood-700";
}

const FILTROS: { valor: "TODAS" | StatusTarefa; rotulo: string }[] = [
  { valor: "TODAS", rotulo: "Todas" },
  { valor: "DEFINIDA", rotulo: "Definidas" },
  { valor: "EM_PROGRESSO", rotulo: "Em progresso" },
  { valor: "COMPLETA", rotulo: "Concluídas" },
];
