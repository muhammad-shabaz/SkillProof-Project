'use strict';

const PDFDocument = require('pdfkit');
const fs = require('fs');
const path = require('path');

/**
 * Generate a real PDF portfolio with PDFKit. Returns a stream that can be
 * piped straight to an HTTP response.
 */
function generatePortfolioPdf(view) {
  const doc = new PDFDocument({ size: 'A4', margins: { top: 54, bottom: 54, left: 54, right: 54 }, info: {
    Title: `${view.person.name} — Portfolio`,
    Author: view.person.name,
    Subject: view.portfolio.tagline || 'SkillProof portfolio'
  } });

  const accent = view.portfolio.accentColor || '#3B82F6';
  const text = '#111827';
  const muted = '#5B6472';
  const rule = '#E2E8F0';
  const pageWidth = doc.page.width - 108;

  const ensureSpace = (needed = 60) => {
    if (doc.y + needed > doc.page.height - 60) doc.addPage();
  };

  const heading = (label) => {
    ensureSpace(48);
    doc.moveDown(0.7);
    doc.fillColor(accent).fontSize(9).font('Helvetica-Bold').text(label.toUpperCase(), { characterSpacing: 1.4 });
    doc.moveDown(0.2);
    doc.moveTo(54, doc.y).lineTo(54 + pageWidth, doc.y).strokeColor(rule).lineWidth(1).stroke();
    doc.moveDown(0.5);
  };

  const body = (value, options = {}) => {
    if (!value) return;
    ensureSpace(30);
    doc.fillColor(options.color || text).fontSize(options.size || 10).font(options.bold ? 'Helvetica-Bold' : 'Helvetica')
      .text(String(value), { lineGap: 2.5, align: options.align || 'left' });
    doc.moveDown(0.35);
  };

  const labelValue = (label, value) => {
    if (!value) return;
    ensureSpace(20);
    doc.fillColor(muted).fontSize(9).font('Helvetica-Bold').text(`${label}: `, { continued: true });
    doc.fillColor(text).font('Helvetica').text(String(value));
  };

  // Header ------------------------------------------------------------------
  doc.rect(0, 0, doc.page.width, 132).fill('#0B1220');
  doc.fillColor('#F8FAFC').fontSize(24).font('Helvetica-Bold').text(view.person.name, 54, 46, { width: pageWidth });
  doc.fillColor(accent).fontSize(11).font('Helvetica').text(view.person.headline || view.portfolio.title || '', 54, 78, { width: pageWidth });
  const contact = [view.person.location, view.person.email, view.person.phone].filter(Boolean).join('  ·  ');
  if (contact) doc.fillColor('#94A3B8').fontSize(9).text(contact, 54, 98, { width: pageWidth });
  doc.y = 152;

  if (view.portfolio.tagline) body(view.portfolio.tagline, { color: muted, size: 10 });
  const visible = new Set(view.sections.filter((s) => s.visible).map((s) => s.type));

  if (visible.has('intro') && view.portfolio.about) {
    heading('Profile');
    body(view.portfolio.about);
  }

  if (visible.has('education') && view.education.length) {
    heading('Education');
    for (const item of view.education) {
      ensureSpace(60);
      body(item.degree, { bold: true, size: 11 });
      body([item.institution, item.field].filter(Boolean).join(' · '), { color: muted, size: 9 });
      const dates = [item.startDate, item.endDate].filter(Boolean).join(' – ');
      const gpa = item.gpa != null ? `GPA ${item.gpa}/${item.scale}` : null;
      labelValue('Period', [dates, gpa, item.status].filter(Boolean).join('  ·  '));
      if (item.description) body(item.description, { size: 9.5 });
      doc.moveDown(0.3);
    }
  }

  if (visible.has('skills') && view.skills.length) {
    heading('Skills and evidence');
    for (const skill of view.skills) {
      ensureSpace(30);
      doc.fillColor(text).fontSize(10).font('Helvetica-Bold').text(skill.name, { continued: true });
      doc.fillColor(muted).font('Helvetica').text(`  ${skill.level} · ${skill.evidenceLabel}${skill.evidenceCount ? ` (${skill.evidenceCount} item${skill.evidenceCount === 1 ? '' : 's'})` : ''}`);
      if (skill.evidence.length) {
        doc.fillColor(muted).fontSize(8.5).text(skill.evidence.map((e) => e.title).join(' · '));
      }
    }
  }

  if (visible.has('projects') && view.projects.length) {
    heading('Projects');
    for (const project of view.projects) {
      ensureSpace(70);
      body(project.name, { bold: true, size: 11 });
      body([project.role, project.technologies].filter(Boolean).join(' · '), { color: muted, size: 9 });
      if (project.description) body(project.description, { size: 9.5 });
      const urls = [project.githubUrl, project.demoUrl, project.projectUrl].filter(Boolean);
      urls.forEach((url) => body(url, { color: accent, size: 8.5 }));
      doc.moveDown(0.3);
    }
  }

  if (visible.has('experience') && view.experience.length) {
    heading('Experience');
    for (const role of view.experience) {
      ensureSpace(60);
      body(role.title, { bold: true, size: 11 });
      body([role.organization, role.location, [role.startDate, role.endDate].filter(Boolean).join(' – ')].filter(Boolean).join(' · '), { color: muted, size: 9 });
      if (role.responsibilities) body(role.responsibilities, { size: 9.5 });
      if (role.achievements) body(`Achievements: ${role.achievements}`, { size: 9 });
      doc.moveDown(0.3);
    }
  }

  if (visible.has('certificates') && view.certificates.length) {
    heading('Certificates');
    for (const cert of view.certificates) {
      body(`${cert.name} — ${cert.organization}${cert.issueDate ? ` (${cert.issueDate})` : ''}`, { size: 9.5 });
    }
  }

  if (visible.has('achievements') && view.achievements.length) {
    heading('Achievements');
    for (const item of view.achievements) {
      body(item.title, { bold: true, size: 10 });
      if (item.description) body(item.description, { size: 9 });
    }
  }

  if (visible.has('links') && view.links.length) {
    heading('Professional links');
    for (const link of view.links) {
      body(`${link.platform}: ${link.url}`, { color: accent, size: 9 });
    }
  }

  // Footer ------------------------------------------------------------------
  const pages = doc.bufferedPageRange ? doc.bufferedPageRange() : null;
  const range = doc.bufferedPageRange();
  for (let i = range.start; i < range.start + range.count; i += 1) {
    doc.switchToPage(i);
    doc.fillColor('#94A3B8').fontSize(8)
      .text(`Generated by SkillProof · ${new Date().toISOString().slice(0, 10)}`, 54, doc.page.height - 38, { width: pageWidth, align: 'center' });
  }

  doc.end();
  return doc;
}

module.exports = { generatePortfolioPdf };
