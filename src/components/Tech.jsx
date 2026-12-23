import Part from "./Part";

// Teknolojiler: gruplar ve adlar `order` sırasıyla.
// Grup adı başlık değildir: `h3` yalnız proje ve iş adlarındadır; liste adını `aria-labelledby` alır.
export default function Tech({ section, groups }) {
  return (
    <section id="tech" className="tech" aria-labelledby="tech-title">
      <div className="wrap">
        <h2 id="tech-title" tabIndex={-1}>
          <span>{section.heading}</span>
        </h2>
        <div className="tech-groups">
          {groups.map((grup) => (
            <div key={grup.kind} data-kind={grup.kind}>
              <p id={`tech-${grup.kind}`} className="tech-group-name">
                {grup.name}
              </p>
              <ul className="parts" aria-labelledby={`tech-${grup.kind}`}>
                {grup.items.map((oge) => (
                  <Part key={oge.name} name={oge.name} kind={grup.kind} icon={oge.icon} />
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
