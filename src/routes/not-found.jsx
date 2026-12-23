import { Navigate } from "react-router";

// Bilinmeyen yollar ana sayfaya yönlenir (bugünkü davranış).
export default function NotFound() {
  return <Navigate to="/" replace />;
}
