import { RdoDTO } from '../../application/rdo/RdoUseCases.js';

/**
 * Pure zero-dependency PDF 1.4 generator for official RDO documents.
 */
export function generateRdoPdfBuffer(params: {
  companyName: string;
  projectName: string;
  rdo: RdoDTO;
}): Buffer {
  const { companyName, projectName, rdo } = params;

  const lines: string[] = [
    `RELATORIO DIARIO DE OBRA (RDO) #${rdo.reportNumber}`,
    `Empresa: ${companyName}`,
    `Obra: ${projectName}`,
    `Data de Referencia: ${rdo.referenceDate} | Status: ${rdo.status}`,
    `Responsavel: ${rdo.authorName}`,
    '----------------------------------------------------------------',
    `CLIMA: Manha=${rdo.weather.morning} | Tarde=${rdo.weather.afternoon} | Noite=${rdo.weather.night} | Favoravel=${rdo.weather.favorable ? 'Sim' : 'Nao'}`,
    `JORNADA: ${rdo.workHours.startTime} as ${rdo.workHours.endTime} (Intervalo ${rdo.workHours.breakStart}-${rdo.workHours.breakEnd}) | Total: ${rdo.workHours.totalHours}h`,
  ];

  if (rdo.workHours.stoppageReason) {
    lines.push(`Paralisacao: ${rdo.workHours.stoppageReason}`);
  }

  lines.push('----------------------------------------------------------------');
  lines.push(`MAO DE OBRA (${rdo.laborEntries.length}):`);
  if (rdo.laborEntries.length === 0) lines.push('  - Nenhum registro');
  for (const l of rdo.laborEntries) {
    lines.push(`  - ${l.quantity}x ${l.jobFunction} (${l.contractor ?? 'Propria'})`);
  }

  lines.push(`EQUIPAMENTOS (${rdo.equipmentEntries.length}):`);
  if (rdo.equipmentEntries.length === 0) lines.push('  - Nenhum registro');
  for (const eq of rdo.equipmentEntries) {
    lines.push(`  - ${eq.quantity}x ${eq.equipmentName} (${eq.hoursUsed}h)`);
  }

  lines.push(`ATIVIDADES EXECUTADAS (${rdo.activityEntries.length}):`);
  if (rdo.activityEntries.length === 0) lines.push('  - Nenhum registro');
  for (const a of rdo.activityEntries) {
    lines.push(`  - ${a.name}: ${a.executedQty} ${a.unit} (${a.percentComplete}%)`);
  }

  if (rdo.generalNotes) {
    lines.push('----------------------------------------------------------------');
    lines.push(`OBSERVACOES: ${rdo.generalNotes}`);
  }

  if (rdo.approvedBy) {
    lines.push('----------------------------------------------------------------');
    lines.push(`APROVACAO / VALIDACAO: ${rdo.approvedBy} em ${rdo.approvedAt ?? ''}`);
    if (rdo.rejectionReason) lines.push(`Motivo Rejeicao: ${rdo.rejectionReason}`);
  }

  const sanitized = lines.map((line) =>
    line
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^\x20-\x7E]/g, ' ')
      .replace(/\\/g, '\\\\')
      .replace(/\(/g, '\\(')
      .replace(/\)/g, '\\)')
  );

  let streamContent = 'BT\n/F1 10 Tf\n40 780 Td\n14 TL\n';
  for (const l of sanitized) {
    streamContent += `(${l}) Tj T*\n`;
  }
  streamContent += 'ET';

  const objects: string[] = [];
  objects.push('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');
  objects.push('2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n');
  objects.push(
    '3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>\nendobj\n'
  );
  objects.push(
    `4 0 obj\n<< /Length ${Buffer.byteLength(streamContent, 'latin1')} >>\nstream\n${streamContent}\nendstream\nendobj\n`
  );
  objects.push(
    '5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n'
  );

  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [0];
  for (const obj of objects) {
    offsets.push(Buffer.byteLength(pdf, 'latin1'));
    pdf += obj;
  }
  const xrefOffset = Buffer.byteLength(pdf, 'latin1');
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i < offsets.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`;

  return Buffer.from(pdf, 'latin1');
}
