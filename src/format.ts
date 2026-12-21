const nf = (digits: number) =>
  new Intl.NumberFormat('nb-NO', { minimumFractionDigits: digits, maximumFractionDigits: digits })

/** Millimetres to centimetres, as in the notebook. */
export const cm = (mm: number) => nf(0).format(mm / 10)
export const m2 = (v: number) => `${nf(1).format(v)} m²`
