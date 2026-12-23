import { PassThrough } from "node:stream";
import { renderToPipeableStream } from "react-dom/server";
import { ServerRouter } from "react-router";

// Yalnız derlemede ön üretim (`prerender`) için çalışır; sunucu çalışma anı yok (ssr: false).
// `@react-router/node` paketi gerekmesin diye varsayılan giriş yerine bu sade giriş kullanılır
// (Node'un yerleşik `stream` modülü yeter). Akış tamamen bitince (onAllReady) yanıt döner;
// böylece ön üretilen HTML'deki veri akışı kapanır ve tarayıcıda yönlendirici başlar.
export default function handleRequest(
  request,
  responseStatusCode,
  responseHeaders,
  routerContext
) {
  return new Promise((resolve, reject) => {
    let durum = responseStatusCode;
    // Takılırsa derleme sonsuza dek beklemesin.
    const zamanAsimi = setTimeout(() => abort(), 10_000);
    const { pipe, abort } = renderToPipeableStream(
      <ServerRouter context={routerContext} url={request.url} />,
      {
        onAllReady() {
          clearTimeout(zamanAsimi);
          const govde = new PassThrough();
          const akis = new ReadableStream({
            start(denetleyici) {
              govde.on("data", (parca) =>
                denetleyici.enqueue(new Uint8Array(parca))
              );
              govde.on("end", () => denetleyici.close());
              govde.on("error", (hata) => denetleyici.error(hata));
            },
          });
          responseHeaders.set("Content-Type", "text/html; charset=utf-8");
          resolve(new Response(akis, { status: durum, headers: responseHeaders }));
          pipe(govde);
        },
        onShellError(hata) {
          clearTimeout(zamanAsimi);
          reject(hata);
        },
        onError(hata) {
          durum = 500;
          console.error(hata);
        },
      }
    );
  });
}
