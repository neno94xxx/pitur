/* One explicit schedule snapshot, shared by the build and the browser. */
window.getPiturAvailability = function (config, now = new Date()) {
  const generic = {
    title: 'Provjerite prvi slobodan termin.',
    short: 'Dogovorite svoj termin na vrijeme.',
    note: 'Pošaljite upit za novi raspored. Termin potvrđujemo nakon procjene.'
  };
  const snapshot = config.availability;
  if (!snapshot || !/^\d{4}-(0[1-9]|1[0-2])$/.test(snapshot.month) || !Number.isInteger(snapshot.slots) || snapshot.slots < 0 || snapshot.slots > 99) return generic;
  if (snapshot.illustrative !== false && !config.demo) return generic;
  const currentMonth = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Zagreb', year: 'numeric', month: '2-digit' }).format(now);
  if (snapshot.month !== currentMonth) return generic;
  const month = Number(snapshot.month.slice(5)) - 1;
  const months = ['siječanj', 'veljaču', 'ožujak', 'travanj', 'svibanj', 'lipanj', 'srpanj', 'kolovoz', 'rujan', 'listopad', 'studeni', 'prosinac'];
  const inMonths = ['siječnju', 'veljači', 'ožujku', 'travnju', 'svibnju', 'lipnju', 'srpnju', 'kolovozu', 'rujnu', 'listopadu', 'studenome', 'prosincu'];
  const slots = snapshot.slots;
  const last = slots % 10, lastTwo = slots % 100;
  const singular = last === 1 && lastTwo !== 11;
  const few = last >= 2 && last <= 4 && (lastTwo < 12 || lastTwo > 14);
  const label = singular ? 'slobodan termin' : few ? 'slobodna termina' : 'slobodnih termina';
  const note = snapshot.illustrative !== false ? 'Demo raspoloživost · broj termina je ilustrativan.' : 'Termin potvrđujemo nakon procjene i dogovora.';
  return slots === 0 ? {
    title: `Termini za ${months[month]} su popunjeni.`,
    short: 'Zatražite sljedeći slobodan termin.',
    note
  } : {
    title: `Još ${slots} ${label} u ${inMonths[month]}.`,
    short: `Još ${slots} ${label} u ${inMonths[month]}.`,
    note
  };
};
