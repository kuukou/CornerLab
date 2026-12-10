import { useState } from "react";
import { api } from "@/data/api";
import { useData } from "@/data/useData";
import { fmt } from "@/lib/format";
import { METRICS } from "@/lib/metrics";
import { KindTag } from "@/components/ui/primitives";
import { fighterPhotos } from "@/data/fighterPhotos";

export function MethodologyPage() {
  const manifest = useData(api.manifest, "manifest");
  const [creditsLimit, setCreditsLimit] = useState(12);
  return (
    <div className="container-page pt-10 sm:pt-12">
      <div className="max-w-3xl">
        <h1 className="corner-title text-[clamp(2.2rem,5vw,4rem)] font-black">Metodologia</h1>
        <p className="mt-4 text-md leading-relaxed text-muted">
          O CornerLab separa três coisas: o que a fonte publicou, o que nós calculamos a partir disso e o que ainda
          não temos base para afirmar. Nenhum número é inventado; dado ausente aparece como “—”, nunca como zero.
        </p>

        <h2 className="corner-title mt-14 text-xl font-extrabold sm:text-2xl">Origem dos dados</h2>
        <p className="mt-3 leading-relaxed text-muted">
          Os números oficiais de cada luta do UFC são publicados pelo UFCStats. O CornerLab lê esses dados a partir de
          um espelho público em CSV, valida cada linha e guarda tudo num banco próprio e versionado. As médias de
          carreira são recalculadas por nós a partir das estatísticas de cada round. Linhas inválidas e nomes
          ambíguos (dois atletas com o mesmo nome) ficam em quarentena em vez de serem atribuídos por palpite.
        </p>
        {manifest.status === "ready" && (
          <dl className="mt-6 grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)] gap-x-3 gap-y-3 rounded-2xl border border-line bg-surface/50 p-4 text-sm sm:grid-cols-[12rem_minmax(0,1fr)] sm:p-5">
            <dt className="text-faint">Snapshot atual</dt>
            <dd className="num">{fmt.date(manifest.data.generated_at.slice(0, 10))}</dd>
            <dt className="text-faint">Lutadores e eventos</dt>
            <dd className="num">
              {manifest.data.counts.fighters ?? 0} lutadores, {manifest.data.counts.events ?? 0} eventos
            </dd>
            <dt className="text-faint">Itens em quarentena</dt>
            <dd className="num">{manifest.data.quarantined.length}</dd>
            <dt className="text-faint">Versão do contrato</dt>
            <dd className="num">{manifest.data.schema_version}</dd>
          </dl>
        )}

        <h2 className="corner-title mt-14 text-xl font-extrabold sm:text-2xl">Métricas</h2>
        <p className="mt-3 text-muted">
          <KindTag kind="objective" /> publicado pela fonte. <KindTag kind="derived" /> calculado pelo CornerLab a partir
          dos dados oficiais.
        </p>
        <dl className="mt-6 border-t border-line">
          {METRICS.map((m) => (
            <div key={m.key} className="grid gap-2 border-b border-line-soft py-4 sm:grid-cols-[16rem_1fr] sm:gap-6">
              <dt className="flex items-start gap-2 text-sm font-semibold">
                {m.label}
              </dt>
              <dd className="text-sm leading-relaxed text-muted">
                <span className="mb-1.5 block">
                  <KindTag kind={m.kind} />
                </span>
                {m.description}
              </dd>
            </div>
          ))}
        </dl>

        <section aria-labelledby="imagens" className="mt-14">
          <h2 id="imagens" className="corner-title scroll-mt-24 text-xl font-extrabold sm:text-2xl">Créditos das fotografias</h2>
          <p className="mt-3 leading-relaxed text-muted">
            Os retratos vêm do Wikimedia Commons. Há imagens selecionadas manualmente e uma
            seleção automática conservadora, que exige nome completo e data de nascimento iguais
            entre a base e o Wikidata, além de licença de reutilização identificada pelo Commons.
            Sem foto confirmada, o CornerLab mostra iniciais. Os créditos de cada imagem
            incluem autoria, arquivo original e licença, sem vínculo com os retratados ou o UFC.
          </p>
          <p className="mt-3 text-sm text-faint num">
            {fighterPhotos.length.toLocaleString("pt-BR")} atletas com foto identificada no catálogo.
            A cobertura varia conforme a disponibilidade e a licença da imagem.
          </p>
          <ul className="mt-5 divide-y divide-line-soft border-t border-line text-sm">
            {fighterPhotos.slice(0, creditsLimit).map((photo) => (
              <li key={photo.id} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 py-3">
                <span className="font-medium">{photo.name}</span>
                <span className="text-muted">
                  Foto: {photo.author} ·{" "}
                  <a href={photo.source} target="_blank" rel="noopener noreferrer" className="underline underline-offset-4 hover:text-text">
                    Original
                  </a>{" "}
                  ·{" "}
                  <a href={photo.licenseUrl} target="_blank" rel="noopener noreferrer" className="underline underline-offset-4 hover:text-text">
                    {photo.license}
                  </a>
                </span>
              </li>
            ))}
          </ul>
          {creditsLimit < fighterPhotos.length && (
            <button
              type="button"
              className="press mt-4 min-h-11 rounded-xl border border-line px-4 text-sm font-semibold hover:border-accent/40 hover:bg-hover"
              onClick={() => setCreditsLimit((n) => n + 24)}
            >
              Mostrar mais créditos
              <span className="ml-2 text-faint num">{creditsLimit} de {fighterPhotos.length}</span>
            </button>
          )}
        </section>

        <h2 className="corner-title mt-14 text-xl font-extrabold sm:text-2xl">Leitura responsável</h2>
        <ul className="mt-3 list-disc space-y-2 pl-5 leading-relaxed text-muted">
          <li>O escopo do cartel aparece no perfil: pode ser UFC ou carreira profissional, conforme os dados da fonte. As estatísticas calculadas de luta permanecem restritas ao UFC.</li>
          <li>Médias de carreira não são ajustadas pelo nível dos adversários nesta versão.</li>
          <li>Com menos de 5 lutas no UFC, uma única luta pode mudar muito a média.</li>
          <li>Volume alto de golpes não indica, sozinho, striking superior.</li>
          <li>Cores vermelho e azul indicam o lado da comparação, não o corner oficial da luta.</li>
        </ul>

        <h2 id="probabilidades" className="corner-title mt-14 scroll-mt-24 text-xl font-extrabold sm:text-2xl">
          Probabilidades e simulações
        </h2>
        <p className="mt-3 leading-relaxed text-muted">
          O Fight IQ 2.0 calcula, somente após o clique, um índice comparativo baseado em sete estatísticas de carreira (no mínimo cinco disponíveis e cinco lutas UFC para cada atleta). Quando existem cinco lutas concluídas, datadas e com vitória ou derrota para ambos, a forma recente entra como oitavo sinal, com peso menor. Os três sinais de maior impacto aparecem no resultado, junto dos valores observados; a lista completa mostra os pesos. O índice soma 100% e continua limitado entre 30% e 70% de cada lado. Agora a escala das diferenças foi ajustada com lutas anteriores a 2023 e testada em resultados de 2023 a 2025, melhorando o erro histórico sem inventar novos indicadores. Ainda não é probabilidade real de vitória, odd nem previsão validada. Empate, NC, agenda e dados ausentes não viram vitórias por suposição. Os pesos originais e os limites continuam escolhas experimentais; a nova inclinação é fixa e documentada, sem personalização por lutador. Um modelo probabilístico só será publicado quando cumprir estes critérios:
        </p>
        <ol className="mt-3 list-decimal space-y-2 pl-5 leading-relaxed text-muted">
          <li>Treino apenas com lutas anteriores à data de cada previsão, sem vazamento de informação futura.</li>
          <li>Backtesting em períodos que o modelo não viu.</li>
          <li>Calibração verificada: eventos previstos com 60% acontecem cerca de 60% das vezes.</li>
          <li>Desempenho melhor que modelos de referência simples, medido por log loss e Brier score.</li>
          <li>Intervalos de incerteza exibidos junto com cada estimativa.</li>
        </ol>
        <p className="mt-6 text-sm text-faint">
          Detalhes técnicos no repositório, em{" "}
          <a
            href="https://github.com/kuukou/CornerLab/blob/main/docs/methodology.md"
            rel="noopener noreferrer"
            target="_blank"
            className="underline underline-offset-4"
          >
            docs/methodology.md
          </a>
          .
        </p>
      </div>
    </div>
  );
}
