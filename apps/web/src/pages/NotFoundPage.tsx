import { Button } from "@/components/ui/primitives";

export function NotFoundPage() {
  return (
    <div className="container-page pt-20">
      <p className="text-display font-extrabold leading-none text-line wdth-condensed num">404</p>
      <h1 className="mt-6 text-2xl font-semibold">Página não encontrada</h1>
      <p className="mt-2 text-muted">O endereço pode ter mudado ou o conteúdo não faz parte do snapshot atual.</p>
      <div className="mt-8">
        <Button to="/">Voltar ao início</Button>
      </div>
    </div>
  );
}
