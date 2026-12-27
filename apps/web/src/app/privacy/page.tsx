import Link from 'next/link';

// Da completare prima di pubblicare.
const OWNER = '[NOME E COGNOME]';
const EMAIL = '[EMAIL DEL PROGETTO]';

export default function PrivacyPage() {
  return (
    <div className="max-w-lg mx-auto px-5 py-12 text-gray-700 text-sm leading-relaxed space-y-4">
      <h1 className="text-2xl font-extrabold text-gray-900">Informativa privacy</h1>
      <p><strong>Titolare:</strong> {OWNER}, {EMAIL}.</p>
      <p><strong>Dati raccolti:</strong> nome, email, ruolo, servizio di interesse, quartiere o città se lo indichi, canale e video da cui arrivi.</p>
      <p><strong>Perché:</strong> per avvisarti del lancio di Service to U e capire quali servizi interessano. La base giuridica è il tuo consenso (art. 6.1.a GDPR), che puoi ritirare quando vuoi.</p>
      <p><strong>Chi li tratta:</strong> i dati sono salvati in un foglio Google e non vengono venduti. Google può trattarli anche fuori dall&apos;Unione europea con le garanzie previste dal GDPR.</p>
      <p><strong>Per quanto:</strong> fino al lancio e comunque non oltre 12 mesi dalla registrazione.</p>
      <p><strong>I tuoi diritti:</strong> puoi chiedere accesso, correzione, cancellazione, limitazione e copia dei dati scrivendo a {EMAIL}. Puoi anche presentare reclamo al Garante per la protezione dei dati personali.</p>
      <Link href="/landing" className="inline-block font-semibold text-primary-600 underline">Torna alla pagina</Link>
    </div>
  );
}
