import { memo } from "react";
import About from "./About";
import Contact from "./Contact";
import Experience from "./Experience";
import Hero from "./Hero";
import MotionToggle from "./MotionToggle";
import Navbar from "./Navbar";
import Projects from "./Projects";
import ScrollToTop from "./ScrollToTop";
import Tech from "./Tech";
import { useMotion } from "../motion/useMotion";

// Ana sayfanın görünümü. Detay altında kurulu kalır; verisi aynı olduğu sürece yeniden çizilmez.
function HomeView({ data }) {
  const { site, tech, projects, experiences } = data;
  const { ui, sections } = site;
  useMotion(site.hero.code);

  return (
    <>
      <Navbar
        nav={site.nav}
        author={site.meta.author}
        ui={ui}
        cv={site.cv}
        links={site.contact.links}
        tech={tech}
        projects={projects}
        experiences={experiences}
      />
      <main>
        <Hero hero={site.hero} author={site.meta.author} cv={site.cv} ui={ui} />
        {/* Görsel sırada girişin düğmesidir: Tab ile girişten sonra gelir */}
        <MotionToggle ui={ui} />
        <About section={sections.about} about={site.about} />
        <Tech section={sections.tech} groups={tech} />
        <Projects section={sections.projects} projects={projects} tech={tech} ui={ui} />
        <Experience section={sections.experiences} experiences={experiences} projects={projects} />
        <Contact section={sections.contact} contact={site.contact} ui={ui} />
      </main>
      <ScrollToTop ui={ui} />
    </>
  );
}

export default memo(HomeView);
