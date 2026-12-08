import { api } from "@/data/api";
import { useData } from "@/data/useData";
import { fmt } from "@/lib/format";
import { METRICS } from "@/lib/metrics";
import { KindTag } from "@/components/ui/primitives";
import { fighterPhotos } from "@/data/fighterPhotos";

export function MethodologyPage() {
  const manifest = useData(api.manifest, "manifest");
  return (
    <div className="container-page pt-12">
      <div className="max-w-3xl">
        <h1 className="text-4xl font-extrabold tracking-tight wdth-condensed">Metodologia</h1>
        <p className="mt-4 text-md leading-relaxed text-muted">
          O CornerLab separa três coisas: o que a fonte publicou, o que nós calculamos a partir disso e o que ainda
          não temos base para afirmar. Nenhum número é inventado; dado ausente aparece como “—”, nunca como zero.
        </p>

        <h2 className="mt-14 text-xl font-semibold wdth-semi">Origem dos dados</h2>
        <p className="mt-3 leading-relaxed text-muted">
          Os números oficiais de cada luta do UFC são publicados pelo UFCStats. O CornerLab lê esses dados a partir de
          um espelho público em CSV, valida cada linha e guarda tudo num banco próprio e versionado. As médias de
          carreira são recalculadas por nós a partir das estatísticas de cada round. Linhas inválidas e nomes
          ambíguos (dois atletas com o mesmo nome) ficam em quarentena em vez de serem atribuídos por palpite.
        </p>
        {manifest.status === "ready" && (
          <dl className="mt-6 grid grid-cols-[12rem_1fr] gap-y-2 border-t border-line pt-4 text-sm">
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

        <h2 className="mt-14 text-xl font-semibold wdth-semi">Métricas</h2>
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
          <h2 id="imagens" className="scroll-mt-24 text-xl font-semibold wdth-semi">Créditos das fotografias</h2>
          <p className="mt-3 leading-relaxed text-muted">
            Os retratos vêm de arquivos selecionados do Wikimedia Commons, conferidos individualmente.
            As imagens são exibidas em miniaturas, com enquadramento adaptado à tela por CSS;
            o CornerLab não tem vínculo com seus autores. Sem licença verificável ou identidade confirmada,
            usamos as iniciais do atleta em vez de atribuir uma foto por palpite.
          </p>
          <ul className="mt-5 divide-y divide-line-soft border-t border-line text-sm">
            {fighterPhotos.map((photo) => (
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
        </section>

        <h2 className="mt-14 text-xl font-semibold wdth-semi">Leitura responsável</h2>
        <ul className="mt-3 list-disc space-y-2 pl-5 leading-relaxed text-muted">
          <li>O cartel exibido considera apenas lutas no UFC; lutas em outras organizações não entram.</li>
          <li>Médias de carreira não são ajustadas pelo nível dos adversários nesta versão.</li>
          <li>Com menos de 5 lutas no UFC, uma única luta pode mudar muito a média.</li>
          <li>Volume alto de golpes não indica, sozinho, striking superior.</li>
          <li>Cores vermelho e azul indicam o lado da comparação, não o corner oficial da luta.</li>
        </ul>

        <h2 id="probabilidades" className="mt-14 scroll-mt-24 text-xl font-semibold wdth-semi">
          Probabilidades e simulações
        </h2>
        <p className="mt-3 leading-relaxed text-muted">
          Ainda não publicamos probabilidade de vitória. Um modelo só vai ao ar quando cumprir todos estes critérios:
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
