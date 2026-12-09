/** CSV formula-injection defense for spreadsheet-oriented exports. */
export function safeCsvCell(value:unknown):string{
 const raw=String(value??"");
 const protectedValue=/^[\s]*[=+@\-]/.test(raw)?"'"+raw:raw;
 return '"'+protectedValue.replace(/"/g,'""')+'"';
}
export function csvRow(values:unknown[]):string{return values.map(safeCsvCell).join(",")}
