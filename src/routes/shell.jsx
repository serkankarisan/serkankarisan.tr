import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Outlet, useMatches } from "react-router";
import { homeData } from "../components/homeData";
import HomeView from "../components/HomeView";
import { endTour } from "../motion/tourStart";

// Ana sayfa ile proje detayının birlikte kurulu kalması. Ana sayfa bir kez kurulunca
// detay açıkken de kalır, detay onun üstünde açılır ve kapanış hareketi bitene kadar durur. Detayın görünümü
// yolun kendi parçasındadır (`handle.View`): ana sayfanın ilk yüklemesine girmez.
// Doğrudan açılışta ana sayfa yoktur; detayı yolun kendisi çizer (routes/project.jsx).
export default function Shell() {
  const matches = useMatches();
  const home = matches.find((match) => match.id === "routes/home");
  const detail = matches.find((match) => match.id === "routes/project");

  const [kept, setKept] = useState(null);
  const data = home?.data ?? kept;
  if (data !== kept) setKept(data);
  if (data) homeData.current = data;

  const [shown, setShown] = useState(null);
  const current = data && detail?.data ? detail : null;
  if (current && (shown?.data !== current.data || shown.closing)) {
    setShown({ View: current.handle.View, data: current.data, closing: false });
  } else if (!current && shown && !shown.closing) {
    setShown({ ...shown, closing: true });
  }

  // Sunum detaya girmez.
  const inDetail = Boolean(detail);
  useEffect(() => {
    if (inDetail) endTour();
  }, [inDetail]);

  // Tarayıcı kendi geçişini gösterdiyse (iPhone'da kenardan kaydırma) ikincisi oynamaz.
  const still = useRef(false);
  useEffect(() => {
    const note = (event) => (still.current = Boolean(event.hasUAVisualTransition));
    window.addEventListener("popstate", note);
    return () => window.removeEventListener("popstate", note);
  }, []);

  // Ana sayfa kurulunca tarayıcı geri, ileri ve yenilede yeri yine kendisi koyar. Belge bir detay adresinden
  // yüklendiyse (yenilenen detaydan geri; uygulama kurulmadan basılsa da) ana sayfa o projede açılır. Hareketin
  // kurulumundan (useEffect) önce kaydırılır: açılış oynamaz.
  useLayoutEffect(() => {
    if (!data) return;
    window.history.scrollRestoration = "auto";
    const loaded = window.performance.getEntriesByType("navigation")[0]?.name;
    const slug = loaded && new URL(loaded).pathname.match(/^\/projeler\/([^/]+)/)?.[1];
    if (!slug) return;
    const project = document.getElementById(`project-${slug}`);
    project?.scrollIntoView({ behavior: "instant" });
    project?.querySelector(".detail-link")?.focus({ preventScroll: true });
  }, [data]);

  return (
    <>
      {data && <HomeView data={data} />}
      <Outlet context={{ covered: Boolean(data) }} />
      {shown && <shown.View key={shown.data.project.slug} data={shown.data} overlay closing={shown.closing} still={still} onClosed={() => setShown(null)} />}
    </>
  );
}
