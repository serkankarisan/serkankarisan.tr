// Teknoloji parçası; biçimi grubun türünden (`kind`) gelir. Proje etiketleri de aynı parçadır.
export default function Part({ name, kind, icon }) {
  return (
    <li className="yuva">
      <div className={`el t-${kind}`}>
        {icon && <img src={icon} alt="" width="27" height="27" loading="lazy" />}
        {name}
      </div>
    </li>
  );
}
