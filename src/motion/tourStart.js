// Sunumun ilk yüklemede inen küçük parçası; gerisi (motion/tour.js) düğmeye basınca iner.
// Ses bağlamı tıklamanın içinde kurulur, parça beklenmez: tarayıcı sese ancak böyle izin verir.
export const audio = { ctx: null };

let loading = false;

// `beforeOpen`: parça inince, sunum açılmadan hemen önce (telefon menüsü kapanır).
export async function startTour(ui, beforeOpen) {
  if (loading) return;
  loading = true;
  try {
    audio.ctx ??= new AudioContext();
    audio.ctx.resume();
  } catch {
    audio.ctx = null; // ses kurulamazsa sunum sessiz sürer
  }
  try {
    const { openTour } = await import("./tour");
    beforeOpen?.();
    if (window.location.pathname === "/") openTour(ui); // beklerken detaya geçildiyse açılmaz
  } catch (error) {
    console.error(error);
  } finally {
    loading = false;
  }
}

export const endTour = () => window.dispatchEvent(new Event("tour:end"));
