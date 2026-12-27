import Link from 'next/link';

// Da completare prima di pubblicare.
const OWNER = '[NOME E COGNOME]';
const EMAIL = '[EMAIL DEL PROGETTO]';

export default function PrivacyPage() {
  return (
    <div className="max-w-xl mx-auto px-5 py-12 text-[17px] leading-relaxed space-y-4">
      <h1 className="text-4xl font-extrabold">Informativa privacy</h1>
      <p><strong>Titolare:</strong> {OWNER}, {EMAIL}.</p>
      <h2 className="text-2xl font-extrabold pt-4">Se ti iscrivi alla lista</h2>
      <p><strong>Dati raccolti:</strong> nome, email, ruolo, servizio di interesse, quartiere o città se lo indichi, canale e video da cui arrivi.</p>
      <p><strong>Perché:</strong> per avvisarti del lancio di Service to U e capire quali servizi interessano. La base giuridica è il tuo consenso (art. 6.1.a GDPR), che puoi ritirare quando vuoi.</p>
      <p><strong>Dove e per quanto:</strong> in un foglio Google, fino al lancio e comunque non oltre 12 mesi. Google può trattarli anche fuori dall’Unione europea con le garanzie previste dal GDPR.</p>
      <h2 className="text-2xl font-extrabold pt-4">Se usi l’app</h2>
      <p><strong>Dati raccolti:</strong> nome, cognome, email, telefono se lo aggiungi, zona, prenotazioni con indirizzo e note, messaggi e recensioni. La password è salvata in forma cifrata e non possiamo leggerla.</p>
      <p><strong>Chi li vede:</strong> l’indirizzo e il cognome del cliente li vede solo il professionista che accetta. Il profilo di un professionista (nome, iniziale del cognome, zona, prezzi, orari e recensioni) è pubblico.</p>
      <p><strong>Perché:</strong> per far funzionare le prenotazioni che chiedi (art. 6.1.b GDPR). Nessun dato viene venduto.</p>
      <p><strong>Dove e per quanto:</strong> sui server dei fornitori che ospitano app e database, finché tieni l’account. Puoi chiederne la cancellazione quando vuoi.</p>
      <h2 className="text-2xl font-extrabold pt-4">I tuoi diritti</h2>
      <p>Puoi chiedere accesso, correzione, cancellazione, limitazione e copia dei dati scrivendo a {EMAIL}. Puoi anche presentare reclamo al Garante per la protezione dei dati personali.</p>
      <Link href="/" className="link inline-block py-2">Torna a Service to U</Link>
    </div>
  );
}
