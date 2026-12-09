import { ArrowRight, BookOpen, CircleHelp, Leaf, ShieldCheck, Sprout, ThermometerSun } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { PageHeading } from "../../components/app/ui.js";

const guides = [
  { title: "Tomates", detail: "À l’ombre et ventilées · Éviter l’humidité", icon: ThermometerSun, tone: "tomato" },
  { title: "Oignons", detail: "Au sec, dans des filets · Retirer les bulbes abîmés", icon: Sprout, tone: "onion" },
  { title: "Légumes-feuilles", detail: "Au frais rapidement · Préserver l’humidité sans excès", icon: Leaf, tone: "leaf" },
];

export function HealthPage() {
  const navigate = useNavigate();
  return (
    <section className="page-enter">
      <PageHeading title="Des cultures en pleine santé." subtitle="Observez vos parcelles et préservez la qualité de vos récoltes."
        action={<button className="button button-primary" onClick={() => navigate("/app/assistant")}><CircleHelp size={17} /> Demander un conseil</button>} />
      <div className="health-alert"><span className="health-alert-icon"><ThermometerSun size={20} /></span><div><strong>Un doute sur une culture ou une récolte ?</strong><p>Décrivez vos observations à l’assistant pour obtenir des pistes à vérifier.</p></div><button className="text-button" onClick={() => navigate("/app/assistant")}>Parler à l’assistant <ArrowRight size={15} /></button></div>
      <div className="health-section-heading"><h2>Préserver vos cultures</h2><span>Conseils pratiques</span></div>
      <div className="guide-grid">
        {guides.map(({ title, detail, icon: Icon, tone }) => <article className="panel guide-card" key={title}><span className={`guide-icon ${tone}`}><Icon size={22} /></span><div><h3>{title}</h3><p>{detail}</p></div><ShieldCheck size={18} className="guide-check" /></article>)}
      </div>
      <div className="health-bottom-grid">
        <section className="health-assistant-card"><div className="assistant-mark"><Sprout size={21} /></div><h2>Un symptôme inhabituel ?</h2><p>Décrivez ce que vous observez et obtenez des conseils de vérification, sans diagnostic automatique.</p><button className="button button-primary" onClick={() => navigate("/app/assistant")}><span>✦</span> Demander à l’assistant</button><small>Un conseil indicatif ne remplace pas un diagnostic professionnel.</small></section>
        <section className="panel conservation-card"><div className="panel-heading"><div><h2>Bien conserver, moins perdre.</h2><p>Quelques gestes simples pour protéger vos récoltes.</p></div><BookOpen size={21} /></div>
          <div className="conservation-guides">{guides.map(({ title, detail, icon: Icon, tone }) => <div className="conservation-row" key={title}><span className={`guide-icon small ${tone}`}><Icon size={17} /></span><div><strong>{title}</strong><small>{detail}</small></div><ArrowRight size={16} /></div>)}</div>
          <button className="text-button" onClick={() => navigate("/app/assistant")}>Poser une question sur la conservation <ArrowRight size={15} /></button>
        </section>
      </div>
      <p className="api-limitation"><CircleHelp size={15} /> Le Swagger ne définit pas de route pour enregistrer des observations de parcelle. Cette page propose des conseils et un accès direct à l’assistant agricole.</p>
    </section>
  );
}
