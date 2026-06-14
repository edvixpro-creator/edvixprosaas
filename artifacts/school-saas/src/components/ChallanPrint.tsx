import { useRef } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Printer, X, MessageSquare } from "lucide-react";
import type { ChallanSettings, ChallanSubject, SchoolInfo } from "@/lib/challan-utils";
import { CHALLAN_FORMATS, COPY_BADGE_COLORS } from "@/lib/challan-utils";

// ─── QR Code helper ───────────────────────────────────────────────────────────

function getQRContent(settings: ChallanSettings, subject: ChallanSubject, netBefore: number): string {
  if (settings.qrCodeContent === "iban" && settings.bankIBAN)
    return settings.bankIBAN;
  if (settings.qrCodeContent === "payment_summary")
    return `Challan:${subject.feeBillNo}|Amt:${netBefore}|Due:${subject.dueDate}`;
  return subject.feeBillNo;
}

function qrUrl(data: string, size = 64): string {
  return `https://api.qrserver.com/v1/create-qr-code/?size=${size}x${size}&margin=4&data=${encodeURIComponent(data)}`;
}

// ─── Amount in Words ──────────────────────────────────────────────────────────

const ONES = ["", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine",
  "Ten", "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen", "Seventeen",
  "Eighteen", "Nineteen"];
const TENS = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];

function toWords(n: number): string {
  if (n === 0) return "Zero";
  if (n < 0) return "Minus " + toWords(-n);
  if (n < 20) return ONES[n];
  if (n < 100) return TENS[Math.floor(n / 10)] + (n % 10 ? " " + ONES[n % 10] : "");
  if (n < 1000) return ONES[Math.floor(n / 100)] + " Hundred" + (n % 100 ? " " + toWords(n % 100) : "");
  if (n < 100000) return toWords(Math.floor(n / 1000)) + " Thousand" + (n % 1000 ? " " + toWords(n % 1000) : "");
  if (n < 10000000) return toWords(Math.floor(n / 100000)) + " Lakh" + (n % 100000 ? " " + toWords(n % 100000) : "");
  return toWords(Math.floor(n / 10000000)) + " Crore" + (n % 10000000 ? " " + toWords(n % 10000000) : "");
}

function amountInWords(n: number) {
  const rounded = Math.round(n);
  return "Rupees " + toWords(rounded) + " Only";
}

// ─── Single Copy ──────────────────────────────────────────────────────────────

function ChallanCopy({
  subject,
  school,
  settings,
  copyIndex,
}: {
  subject: ChallanSubject;
  school: SchoolInfo;
  settings: ChallanSettings;
  copyIndex: number;
}) {
  const fmt = CHALLAN_FORMATS.find((f) => f.id === (settings.challanFormat ?? 1)) ?? CHALLAN_FORMATS[0];
  const badge = COPY_BADGE_COLORS[copyIndex % COPY_BADGE_COLORS.length];
  const copyLabel = settings.copies[copyIndex]?.label ?? `Copy ${copyIndex + 1}`;

  const compact = settings.printMode === "compact";
  const basePx = settings.fontSize === "small" ? 7 : settings.fontSize === "large" ? 9 : 8;
  const smPx   = basePx - 1;
  const xsPx   = basePx - 1.5;

  const schoolName    = settings.schoolNameOverride    || school.name;
  const schoolAddress = settings.schoolAddressOverride || school.address || "";
  const hasBankDetails = settings.bankName || settings.bankAccountNo || settings.bankIBAN;

  const rows = subject.rows;
  const currentFee = rows.reduce((s, r) => s + r.amount + (r.fineAmount || 0) - (r.concessionAmount || 0), 0);
  const arrears   = settings.showPreviousBalance ? subject.arrears : 0;
  const netBefore = currentFee + arrears;
  const fineAmt   = settings.fineType === "fixed" ? settings.fixedFineAmount
                  : settings.fineType === "daily"  ? settings.dailyFineAmount : 0;
  const netAfter  = netBefore + fineAmt;

  const issueDateStr = new Date(subject.issueDate).toLocaleDateString("en-PK");
  const dueDateStr   = subject.dueDate ? new Date(subject.dueDate).toLocaleDateString("en-PK") : "—";
  const validityDate = (() => {
    const d = new Date(subject.dueDate || subject.issueDate);
    d.setDate(d.getDate() + (settings.validityDays ?? 30));
    return d.toLocaleDateString("en-PK");
  })();

  // ── shared style shortcuts ──────────────────────────────────────────────────
  const vLine: React.CSSProperties = { borderRight: `1px solid ${fmt.header}30` };
  const hLine: React.CSSProperties = { borderBottom: `1px solid #e5e7eb` };

  const qrData = getQRContent(settings, subject, netBefore);

  return (
    <div style={{
      width: "100%",
      height: "100%",
      fontFamily: "'Arial', sans-serif",
      border: `1.5px solid ${fmt.header}`,
      borderRadius: 4,
      overflow: "hidden",
      pageBreakInside: "avoid",
      backgroundColor: "#fff",
      display: "flex",
      flexDirection: "column",
      position: "relative",
    }}>

      {/* ══════════════ WATERMARK ══════════════ */}
      {settings.watermarkEnabled && settings.watermarkText && (
        <div style={{
          position: "absolute",
          top: "50%", left: "50%",
          transform: "translate(-50%, -50%) rotate(-35deg)",
          fontSize: compact ? 28 : 36,
          fontWeight: 900,
          color: `rgba(0,0,0,${(settings.watermarkOpacity ?? 8) / 100})`,
          letterSpacing: 4,
          textTransform: "uppercase",
          whiteSpace: "nowrap",
          pointerEvents: "none",
          zIndex: 10,
          userSelect: "none",
        }}>
          {settings.watermarkText}
        </div>
      )}

      {/* ══════════════ HEADER BAND ══════════════ */}
      <div style={{
        backgroundColor: fmt.header,
        padding: compact ? "5px 8px" : "7px 10px",
        display: "flex",
        alignItems: "center",
        gap: 8,
      }}>
        {/* Logo */}
        {school.logoUrl ? (
          <img src={school.logoUrl} alt="" style={{
            width: compact ? 30 : 38, height: compact ? 30 : 38,
            borderRadius: "50%", objectFit: "cover", flexShrink: 0,
            border: "2px solid rgba(255,255,255,0.5)", backgroundColor: "#fff",
          }} />
        ) : (
          <div style={{
            width: compact ? 30 : 38, height: compact ? 30 : 38,
            borderRadius: "50%", backgroundColor: "rgba(255,255,255,0.15)",
            border: "2px solid rgba(255,255,255,0.4)",
            display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0,
          }}>
            <span style={{ color: "#fff", fontWeight: 900, fontSize: compact ? 12 : 15 }}>
              {schoolName.charAt(0).toUpperCase()}
            </span>
          </div>
        )}

        {/* School info */}
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ color: "#fff", fontWeight: 800, fontSize: compact ? 9.5 : 11, letterSpacing: 0.3, textTransform: "uppercase", lineHeight: 1.2 }}>
            {schoolName}
          </div>
          {schoolAddress && (
            <div style={{ color: "rgba(255,255,255,0.8)", fontSize: xsPx, marginTop: 1.5 }}>
              {schoolAddress}
            </div>
          )}
          {(settings.schoolWhatsApp || school.phone) && (
            <div style={{ color: "rgba(255,255,255,0.7)", fontSize: xsPx - 0.5, marginTop: 1 }}>
              {settings.schoolWhatsApp ? `WhatsApp: ${settings.schoolWhatsApp}` : `Ph: ${school.phone}`}
            </div>
          )}
          {settings.processorLine && (
            <div style={{ color: "rgba(255,255,255,0.55)", fontSize: xsPx - 1, marginTop: 1 }}>
              {settings.processorLine}
            </div>
          )}
        </div>

        {/* Copy badge */}
        <div style={{ flexShrink: 0, textAlign: "center" }}>
          <div style={{
            backgroundColor: badge.bg, color: badge.text,
            padding: compact ? "2px 6px" : "3px 9px",
            borderRadius: 20,
            fontWeight: 800, fontSize: compact ? 7 : 8,
            letterSpacing: 0.5, textTransform: "uppercase",
            whiteSpace: "nowrap", border: "1.5px solid rgba(255,255,255,0.3)",
          }}>
            {copyLabel}
          </div>
        </div>
      </div>

      {/* ══════════════ CHALLAN ID BAR ══════════════ */}
      <div style={{
        backgroundColor: fmt.header + "12",
        borderBottom: `1px solid ${fmt.header}25`,
        padding: "4px 10px",
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 8,
      }}>
        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
          <span style={{ fontSize: xsPx, color: "#6b7280", fontWeight: 600 }}>CHALLAN NO.</span>
          <span style={{
            fontSize: basePx, fontWeight: 900, color: fmt.header,
            backgroundColor: "#fff",
            border: `1.5px solid ${fmt.header}`,
            borderRadius: 3, padding: "1px 6px", letterSpacing: 0.5,
          }}>
            {subject.feeBillNo}
          </span>
        </div>
        <div style={{ display: "flex", gap: 12 }}>
          <div style={{ fontSize: xsPx, color: "#6b7280" }}>
            <span style={{ fontWeight: 600 }}>Issue:</span>{" "}
            <span style={{ color: "#1f2937", fontWeight: 700 }}>{issueDateStr}</span>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
            <span style={{ fontSize: xsPx, color: "#6b7280", fontWeight: 600 }}>DUE DATE:</span>
            <span style={{
              fontSize: basePx,
              fontWeight: 900,
              color: "#fff",
              backgroundColor: "#dc2626",
              border: "1.5px solid #b91c1c",
              borderRadius: 3,
              padding: "1px 7px",
              letterSpacing: 0.4,
              whiteSpace: "nowrap",
            }}>{dueDateStr}</span>
          </div>
          {!compact && (
            <div style={{ fontSize: xsPx, color: "#6b7280" }}>
              <span style={{ fontWeight: 600 }}>Valid:</span>{" "}
              <span style={{ color: "#1f2937", fontWeight: 700 }}>{validityDate}</span>
            </div>
          )}
        </div>
      </div>

      {/* ══════════════ STUDENT INFO GRID ══════════════ */}
      <div style={{
        display: "grid",
        gridTemplateColumns: "1fr 1fr",
        borderBottom: `1.5px solid ${fmt.header}30`,
        backgroundColor: "#fafafa",
      }}>
        {[
          settings.showStudentName    && ["Student Name",    subject.studentName],
          settings.showAdmissionNo    && ["Admission No.",   subject.admissionNo],
          settings.showFatherName     && subject.fatherName && ["Father Name", subject.fatherName],
          settings.showRollNo         && subject.rollNo     && ["Roll No.",    subject.rollNo],
          settings.showClass          && ["Class / Grade",   subject.className + (settings.showSection && subject.section ? ` — ${subject.section}` : "")],
          settings.showCampus         && subject.campus     && ["Campus",      subject.campus],
          settings.showFamilyId       && subject.familyId   && ["Family ID",   subject.familyId],
          ["Month",                   subject.issuanceMonth],
        ].filter(Boolean).map((pair: any, i, arr) => (
          <div key={i} style={{
            padding: compact ? "3px 8px" : "4px 8px",
            ...hLine,
            ...(i % 2 === 0 ? vLine : {}),
            borderBottom: i < arr.length - 2 ? `1px solid ${fmt.header}18` : "none",
          }}>
            <div style={{ fontSize: xsPx, color: "#9ca3af", fontWeight: 600, textTransform: "uppercase", letterSpacing: 0.3 }}>
              {pair[0]}
            </div>
            <div style={{ fontSize: basePx, color: "#111827", fontWeight: 700, marginTop: 1 }}>
              {pair[1] || "—"}
            </div>
          </div>
        ))}
      </div>

      {/* ══════════════ FEE TABLE ══════════════ */}
      <div style={{ borderBottom: `1.5px solid ${fmt.header}30`, flex: 1, overflow: "hidden" }}>
        {/* Table header */}
        <div style={{
          display: "grid",
          gridTemplateColumns: "1fr 26% 22%",
          backgroundColor: fmt.subHeader,
          padding: compact ? "2.5px 8px" : "3.5px 8px",
        }}>
          <span style={{ fontSize: xsPx, color: "#fff", fontWeight: 700, textTransform: "uppercase", letterSpacing: 0.4 }}>Fee Description</span>
          <span style={{ fontSize: xsPx, color: "rgba(255,255,255,0.85)", fontWeight: 600, textAlign: "center" }}>Period</span>
          <span style={{ fontSize: xsPx, color: "rgba(255,255,255,0.85)", fontWeight: 600, textAlign: "right" }}>Amount (Rs.)</span>
        </div>

        {/* Fee rows */}
        {rows.map((row, i) => {
          const net = row.amount + (settings.showFineRow ? (row.fineAmount || 0) : 0) - (settings.showDiscountRow ? (row.concessionAmount || 0) : 0);
          return (
            <div key={i} style={{
              display: "grid",
              gridTemplateColumns: "1fr 26% 22%",
              padding: compact ? "2.5px 8px" : "3.5px 8px",
              borderBottom: `1px solid #f3f4f6`,
              backgroundColor: i % 2 === 0 ? "#fff" : "#fafafa",
            }}>
              <div>
                <span style={{ fontSize: basePx, color: "#1f2937" }}>{row.feeHeadName}</span>
                {settings.showFineRow && (row.fineAmount || 0) > 0 && (
                  <span style={{ fontSize: xsPx, color: "#dc2626", marginLeft: 4 }}>+{(row.fineAmount||0).toLocaleString("en-PK")} fine</span>
                )}
                {settings.showDiscountRow && (row.concessionAmount || 0) > 0 && (
                  <span style={{ fontSize: xsPx, color: "#16a34a", marginLeft: 4 }}>-{(row.concessionAmount||0).toLocaleString("en-PK")} disc.</span>
                )}
              </div>
              <div style={{ fontSize: basePx, color: "#374151", textAlign: "center" }}>{row.billingMonth || "—"}</div>
              <div style={{ fontSize: basePx, fontWeight: 700, color: "#111827", textAlign: "right" }}>{net.toLocaleString("en-PK")}</div>
            </div>
          );
        })}

        {/* Arrears */}
        {settings.showPreviousBalance && arrears > 0 && (
          <div style={{
            display: "grid",
            gridTemplateColumns: "1fr 26% 22%",
            padding: compact ? "2.5px 8px" : "3.5px 8px",
            borderTop: `1px dashed ${fmt.header}40`,
            backgroundColor: "#fffbeb",
          }}>
            <div style={{ fontSize: basePx, color: "#92400e", fontStyle: "italic" }}>Previous Balance / Arrears</div>
            <div />
            <div style={{ fontSize: basePx, fontWeight: 700, color: "#92400e", textAlign: "right" }}>{arrears.toLocaleString("en-PK")}</div>
          </div>
        )}
      </div>

      {/* ══════════════ TOTALS ══════════════ */}
      <div>
        {/* Net before due */}
        <div style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: compact ? "4px 10px" : "5px 10px",
          backgroundColor: fmt.highlight,
          borderBottom: `1px solid ${fmt.highlightText}20`,
        }}>
          <div>
            <div style={{ fontSize: xsPx, color: fmt.highlightText, fontWeight: 600, textTransform: "uppercase", letterSpacing: 0.4 }}>
              Net Payable — Before Due Date
            </div>
            {!compact && (
              <div style={{ fontSize: xsPx - 0.5, color: fmt.highlightText + "99", marginTop: 1 }}>
                {amountInWords(netBefore)}
              </div>
            )}
          </div>
          <div style={{
            fontSize: compact ? 11 : 13, fontWeight: 900, color: fmt.highlightText,
            backgroundColor: "#fff", borderRadius: 4,
            border: `1.5px solid ${fmt.highlightText}40`,
            padding: "2px 10px", minWidth: 60, textAlign: "right",
          }}>
            {netBefore.toLocaleString("en-PK")}
          </div>
        </div>

        {/* Net after due */}
        {settings.showAmountAfterDueDate && (
          <div style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            padding: compact ? "4px 10px" : "5px 10px",
            backgroundColor: fmt.highlightAfterBg,
          }}>
            <div>
              <div style={{ fontSize: xsPx, color: fmt.highlightAfterText, fontWeight: 600, textTransform: "uppercase", letterSpacing: 0.4 }}>
                Net Payable — After Due Date
                {settings.fineType !== "none" && (
                  <span style={{ fontWeight: 400, fontSize: xsPx - 0.5, marginLeft: 4 }}>
                    ({settings.fineType === "fixed" ? `+Rs.${settings.fixedFineAmount} fine` : `+Rs.${settings.dailyFineAmount}/day`}
                    {settings.graceDays > 0 ? `, grace ${settings.graceDays}d` : ""})
                  </span>
                )}
              </div>
              {!compact && (
                <div style={{ fontSize: xsPx - 0.5, color: fmt.highlightAfterText + "99", marginTop: 1 }}>
                  {amountInWords(netAfter)}
                </div>
              )}
            </div>
            <div style={{
              fontSize: compact ? 11 : 13, fontWeight: 900, color: fmt.highlightAfterText,
              backgroundColor: "#fff", borderRadius: 4,
              border: `1.5px solid ${fmt.highlightAfterText}40`,
              padding: "2px 10px", minWidth: 60, textAlign: "right",
            }}>
              {netAfter.toLocaleString("en-PK")}
            </div>
          </div>
        )}
      </div>

      {/* ══════════════ BANK DETAILS ══════════════ */}
      {hasBankDetails && (
        <div style={{
          backgroundColor: fmt.bankBg,
          borderTop: `1.5px solid ${fmt.bankTitleColor}25`,
          borderBottom: `1.5px solid ${fmt.bankTitleColor}25`,
          padding: compact ? "4px 10px" : "5px 10px",
        }}>
          <div style={{ fontSize: xsPx, fontWeight: 800, color: fmt.bankTitleColor, textTransform: "uppercase", letterSpacing: 0.6, marginBottom: compact ? 2 : 3 }}>
            ■ Bank / Payment Details
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: compact ? "1px 12px" : "2px 16px" }}>
            {settings.bankName        && <div style={{ fontSize: xsPx, color: "#374151" }}><span style={{ color: "#9ca3af" }}>Bank: </span><strong>{settings.bankName}</strong></div>}
            {settings.bankBranch      && <div style={{ fontSize: xsPx, color: "#374151" }}><span style={{ color: "#9ca3af" }}>Branch: </span><strong>{settings.bankBranch}</strong></div>}
            {settings.bankBranchCode  && <div style={{ fontSize: xsPx, color: "#374151" }}><span style={{ color: "#9ca3af" }}>Branch Code: </span><strong>{settings.bankBranchCode}</strong></div>}
            {settings.bankAccountTitle && <div style={{ fontSize: xsPx, color: "#374151" }}><span style={{ color: "#9ca3af" }}>Account Title: </span><strong>{settings.bankAccountTitle}</strong></div>}
            {settings.bankAccountNo   && <div style={{ fontSize: xsPx, color: "#374151" }}><span style={{ color: "#9ca3af" }}>Account No.: </span><strong style={{ letterSpacing: 0.4 }}>{settings.bankAccountNo}</strong></div>}
            {settings.bankIBAN        && <div style={{ fontSize: xsPx, color: "#374151", gridColumn: "1 / -1" }}><span style={{ color: "#9ca3af" }}>IBAN: </span><strong style={{ letterSpacing: 0.5 }}>{settings.bankIBAN}</strong></div>}
          </div>
        </div>
      )}

      {/* ══════════════ NOTES ══════════════ */}
      {!compact && (settings.lateFineNote || settings.txnFeeNote || settings.cashNote) && (
        <div style={{
          padding: "4px 10px",
          backgroundColor: fmt.notesBg,
          borderBottom: `1px solid #e5e7eb`,
        }}>
          {settings.lateFineNote && (
            <div style={{ fontSize: xsPx, color: "#6b7280", marginBottom: 1 }}>
              <span style={{ color: fmt.highlightAfterText, fontWeight: 700 }}>⚠ </span>{settings.lateFineNote}
            </div>
          )}
          {settings.txnFeeNote && (
            <div style={{ fontSize: xsPx, color: "#6b7280", marginBottom: 1 }}>
              <span style={{ color: "#6b7280", fontWeight: 700 }}>• </span>{settings.txnFeeNote}
            </div>
          )}
          {settings.cashNote && (
            <div style={{ fontSize: xsPx, color: "#6b7280" }}>
              <span style={{ color: "#6b7280", fontWeight: 700 }}>• </span>{settings.cashNote}
            </div>
          )}
        </div>
      )}

      {/* ══════════════ TERMS & URDU ══════════════ */}
      {settings.showTermsAndConditions && settings.termsText && (
        <div style={{ padding: "4px 10px", borderBottom: "1px solid #e5e7eb", backgroundColor: "#fafafa" }}>
          <div style={{ fontSize: xsPx, fontWeight: 700, color: "#374151", marginBottom: 2, textTransform: "uppercase", letterSpacing: 0.3 }}>Terms & Conditions</div>
          {settings.termsText.split("\n").map((line, i) => (
            <div key={i} style={{ fontSize: xsPx - 0.5, color: "#6b7280" }}>{line}</div>
          ))}
        </div>
      )}

      {settings.showUrduInstructions && settings.urduInstructionsText && (
        <div style={{ padding: "3px 10px", borderBottom: "1px solid #e5e7eb", direction: "rtl" }}>
          <div style={{ fontSize: basePx, color: "#374151", fontFamily: "Noto Nastaliq Urdu, Arial" }}>
            {settings.urduInstructionsText}
          </div>
        </div>
      )}

      {/* ══════════════ FOOTER: CONTACT + FOR BANK USE ══════════════ */}
      <div style={{
        display: "flex",
        gap: 0,
        borderTop: `1.5px solid ${fmt.header}30`,
      }}>
        {/* Contact */}
        <div style={{ flex: 1, padding: compact ? "4px 8px" : "5px 10px", borderRight: `1px dashed ${fmt.header}30` }}>
          {(settings.contactUAN || school.phone) && (
            <div style={{ fontSize: xsPx, color: "#374151" }}>
              <span style={{ color: "#9ca3af" }}>Ph/UAN: </span>
              <strong>{settings.contactUAN || school.phone}</strong>
            </div>
          )}
          {(settings.contactEmail || school.email) && (
            <div style={{ fontSize: xsPx, color: "#374151" }}>
              <span style={{ color: "#9ca3af" }}>Email: </span>{settings.contactEmail || school.email}
            </div>
          )}
          {settings.contactWebsite && (
            <div style={{ fontSize: xsPx, color: "#374151" }}>
              <span style={{ color: "#9ca3af" }}>Web: </span>{settings.contactWebsite}
            </div>
          )}
          {/* Authorized signatory */}
          {(settings.showSignatureArea || settings.showAuthorizedSignatory) && (
            <div style={{ marginTop: compact ? 5 : 8 }}>
              <div style={{ width: 80, borderBottom: `1px solid #374151`, marginBottom: 2 }} />
              <div style={{ fontSize: xsPx, color: "#374151" }}>
                {settings.showAuthorizedSignatory && settings.authorizedSignatoryName
                  ? settings.authorizedSignatoryName : "Authorized Signature"}
              </div>
            </div>
          )}
        </div>

        {/* QR CODE (optional middle column) */}
        {settings.showQRCode && (
          <div style={{
            width: compact ? 58 : 70,
            padding: compact ? "4px 4px" : "5px 6px",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            gap: 2,
            borderRight: `1px dashed ${fmt.header}30`,
          }}>
            <img
              src={qrUrl(qrData, compact ? 48 : 56)}
              alt="QR"
              style={{ width: compact ? 48 : 56, height: compact ? 48 : 56, display: "block" }}
            />
            <div style={{ fontSize: xsPx - 1.5, color: "#9ca3af", textAlign: "center", lineHeight: 1.2 }}>
              {settings.qrCodeContent === "iban" ? "IBAN" : settings.qrCodeContent === "payment_summary" ? "Payment" : "Challan"}
            </div>
          </div>
        )}

        {/* FOR BANK USE ONLY */}
        <div style={{
          width: compact ? 80 : 95,
          padding: compact ? "4px 6px" : "5px 8px",
          backgroundColor: `${fmt.header}08`,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 4,
        }}>
          <div style={{ fontSize: xsPx - 0.5, color: fmt.header, fontWeight: 800, textAlign: "center", textTransform: "uppercase", letterSpacing: 0.4, lineHeight: 1.2 }}>
            For Bank<br />Use Only
          </div>
          <div style={{ width: "100%", display: "flex", flexDirection: "column", gap: compact ? 3 : 5 }}>
            <div>
              <div style={{ fontSize: xsPx - 1, color: "#9ca3af", textTransform: "uppercase" }}>Date</div>
              <div style={{ borderBottom: `1px solid #d1d5db`, height: compact ? 10 : 12 }} />
            </div>
            <div>
              <div style={{ fontSize: xsPx - 1, color: "#9ca3af", textTransform: "uppercase" }}>Teller Stamp</div>
              <div style={{
                height: compact ? 18 : 24, border: `1px dashed #d1d5db`, borderRadius: 3,
                display: "flex", alignItems: "center", justifyContent: "center",
              }}>
                {settings.showStampArea && (
                  <span style={{ fontSize: xsPx - 1.5, color: "#d1d5db" }}>STAMP</span>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── Main Dialog ──────────────────────────────────────────────────────────────

interface ChallanPrintProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  subjects: ChallanSubject[];
  school: SchoolInfo;
  settings: ChallanSettings;
}

export default function ChallanPrint({ open, onOpenChange, subjects, school, settings }: ChallanPrintProps) {
  const printRef = useRef<HTMLDivElement>(null);

  const activeCopies = settings.copies
    .map((c, i) => ({ ...c, index: i }))
    .filter((c) => c.enabled);

  const cols = Math.min(settings.copiesPerPage ?? activeCopies.length, activeCopies.length) || 1;
  const isPortrait = settings.paperSize === "A4-portrait";
  const gridCols   = isPortrait ? 1 : cols;

  // A4 dimensions in mm for aspect ratio simulation in preview
  const pageW = isPortrait ? 210 : 297;
  const pageH = isPortrait ? 297 : 210;

  function handlePrint() {
    const printArea = document.getElementById("challan-print-area");
    if (!printArea) return;
    const pw = window.open("", "_blank", "width=1200,height=850");
    if (!pw) { alert("Please allow popups for this site to print."); return; }
    const pageSize = isPortrait ? "A4 portrait" : "A4 landscape";

    pw.document.write(`<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8"/>
  <title>Fee Challan — ${subjects.length > 1 ? subjects.length + " Students" : subjects[0]?.studentName ?? ""}</title>
  <style>
    *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
    html, body { width: 100%; height: 100%; font-family: Arial, sans-serif; background: #fff; }
    img { display: inline-block; }
    .page-wrapper {
      width: 100%;
      height: 100vh;
      display: flex;
      align-items: stretch;
      justify-content: center;
      padding: 8mm;
      page-break-after: always;
      box-sizing: border-box;
    }
    .page-wrapper:last-child { page-break-after: auto; }
    .challan-row {
      display: grid;
      grid-template-columns: repeat(${gridCols}, 1fr);
      gap: 5px;
      width: 100%;
      height: 100%;
    }
    @page { margin: 0; size: ${pageSize}; }
  </style>
</head>
<body>${printArea.innerHTML}</body>
</html>`);
    pw.document.close();
    pw.focus();
    setTimeout(() => { pw.print(); pw.close(); }, 600);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[96vw] max-h-[90vh] overflow-y-auto bg-slate-200">
        <DialogHeader>
          <div className="flex items-center justify-between">
            <DialogTitle className="flex items-center gap-2">
              Challan Preview
              <span className="text-sm font-normal text-muted-foreground">
                {subjects.length} student{subjects.length !== 1 ? "s" : ""} ·{" "}
                {isPortrait ? "A4 Portrait" : "A4 Landscape"} ·{" "}
                {activeCopies.length} cop{activeCopies.length !== 1 ? "ies" : "y"} per student
              </span>
            </DialogTitle>
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                className="text-green-700 border-green-300 hover:bg-green-50"
                onClick={() => {
                  const s = subjects[0];
                  if (!s) return;
                  const netBefore = s.rows.reduce((sum, r) => sum + r.amount + (r.fineAmount || 0) - (r.concessionAmount || 0), 0);
                  const due = s.dueDate ? new Date(s.dueDate).toLocaleDateString("en-PK") : "—";
                  const lines = [
                    `Dear Parent of *${s.studentName}*,`,
                    ``,
                    `Your fee challan for *${s.issuanceMonth}* is ready.`,
                    ``,
                    `📋 Challan No: *${s.feeBillNo}*`,
                    `💰 Amount Due: *Rs. ${netBefore.toLocaleString("en-PK")}*`,
                    `📅 Due Date: *${due}*`,
                    ``,
                    `Please deposit at the designated bank on or before the due date.`,
                    `Thank you.`,
                  ];
                  if (subjects.length > 1) {
                    window.alert(`WhatsApp sharing works for individual challans. Showing message for ${s.studentName}.`);
                  }
                  window.open(`https://wa.me/?text=${encodeURIComponent(lines.join("\n"))}`, "_blank");
                }}
              >
                <MessageSquare className="w-4 h-4 mr-1" /> WhatsApp
              </Button>
              <Button variant="outline" size="sm" onClick={() => onOpenChange(false)}>
                <X className="w-4 h-4 mr-1" /> Close
              </Button>
              <Button size="sm" onClick={handlePrint}>
                <Printer className="w-4 h-4 mr-1" /> Print
              </Button>
            </div>
          </div>
        </DialogHeader>

        {/* Hidden print source — contains page-wrapper structure for print centering */}
        <div id="challan-print-area" style={{ display: "none" }} ref={printRef}>
          {subjects.map((subject, si) => (
            <div key={si} className="page-wrapper">
              <div className="challan-row">
                {activeCopies.map((copy) => (
                  <ChallanCopy
                    key={copy.index}
                    subject={subject}
                    school={school}
                    settings={settings}
                    copyIndex={copy.index}
                  />
                ))}
              </div>
            </div>
          ))}
        </div>

        {/* Visible preview — simulates A4 page with centered content */}
        <div style={{ display: "flex", flexDirection: "column", gap: 20, alignItems: "center", padding: "8px 0 16px" }}>
          {subjects.map((subject, si) => (
            <div
              key={si}
              style={{
                position: "relative",
                width: "100%",
                maxWidth: `${pageW / pageH * 75}vh`,
                aspectRatio: `${pageW} / ${pageH}`,
                backgroundColor: "#fff",
                boxShadow: "0 4px 24px rgba(0,0,0,0.18)",
                borderRadius: 3,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                padding: "4%",
              }}
            >
              {/* Page corner fold */}
              <div style={{
                position: "absolute", top: 0, right: 0, width: 0, height: 0,
                borderStyle: "solid", borderWidth: "0 18px 18px 0",
                borderColor: `transparent #94a3b8 transparent transparent`,
              }} />
              {/* Challan grid */}
              <div style={{
                display: "grid",
                gridTemplateColumns: `repeat(${gridCols}, 1fr)`,
                gap: 5,
                width: "100%",
                alignSelf: "center",
              }}>
                {activeCopies.map((copy) => (
                  <ChallanCopy
                    key={copy.index}
                    subject={subject}
                    school={school}
                    settings={settings}
                    copyIndex={copy.index}
                  />
                ))}
              </div>
            </div>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}
