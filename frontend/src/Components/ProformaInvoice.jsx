import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import "../Style/bill.css";
import PreviewPage from "./previwpage.jsx";
import CurrencyPage from "../pages/currency.jsx";
import RatePage from "../pages/RatePage.jsx";
import ItemsPage from "../pages/ItemsPage.jsx";
import CustomersPage from "../pages/CustomersPage.jsx";
import { loadWorkspaceData, saveWorkspaceData } from "../services/workspaceData.js";
import { createInvoice, getInvoice, getInvoices, saveInvoice } from "../services/invoices.js";

const COMPANY = {
  name: "IET LOGISTICS PRIVATE LTD",
  address: [
    "3rd Floor Office No: A 312, Kukreja Plaza Plot 46",
    "Sector -11, CBD Belapur Navi Mumbai-400614",
  ],
  contact: "UDYAM-MH-33-0595826  ·  GSTIN : 27AADCV4578P1ZF  ·  PAN: AADCV4578P",
  gstin: "27AADCV4578P1ZF",
  stateCode: "27",
  bank: {
    beneficiary: "IET LOGISTICS PRIVATE LIMITED",
    name: "ICICI BANK",
    address: "GF Vrindavan Bldg No: 15, Shivdham Complex, Dindoshi, Malad East, Mumbai 400097",
    account: "028105009199",
    ifsc: "ICIC0000281",
    branch: "Goregaon East Branch",
  },
};

const getCurrentDate = () => {
  const today = new Date();
  const month = String(today.getMonth() + 1).padStart(2, "0");
  const day = String(today.getDate()).padStart(2, "0");
  return `${today.getFullYear()}-${month}-${day}`;
};

const INITIAL_FORM = {
  proformaNo: "",
  blNo: "",
  blDate: "",
  customerName: "",
  customerGstin: "",
  customerAddress: "",
  bookingNo: "",
  shipper: "",
  shipperAddress: "",
  portLoading: "",
  portDischarge: "",
  placeDelivery: "",
  volume: "",
  containerType: "",
  containerNo: "",
  vessel: "",
  voyage: "",
  vesselVoyage: "",
  sailing: "",
  shippingDocumentType: "shippingBill",
  shippingBillNo: "",
  shippingBillDate: "",
  boeNo: "",
  boeDate: "",
  cargoWeight: "",
  cbm: "",
  preparedBy: "",
  remarks: "",
  taxMode: "intra",
};

function normalizeInvoiceForm(form) {
  const savedForm = form || {};
  const { consigneeName, consigneeAddress, ...savedFields } = savedForm;
  const isLegacyInvoice = !savedForm.shippingDocumentType;
  return {
    ...INITIAL_FORM,
    ...savedFields,
    shipper: savedForm.shipper || consigneeName || (isLegacyInvoice ? savedForm.customerName : "") || "",
    shipperAddress: savedForm.shipperAddress || consigneeAddress || (isLegacyInvoice ? savedForm.customerAddress : "") || "",
    vesselVoyage: savedForm.vesselVoyage || [savedForm.vessel, savedForm.voyage].filter(Boolean).join(" "),
    shippingDocumentType: savedForm.shippingDocumentType || "shippingBill",
  };
}

const createNewInvoiceForm = () => {
  const today = getCurrentDate();
  return {
    ...INITIAL_FORM,
    date: today,
    ltDate: today,
    sailing: today,
  };
};

let nextEmptyChargeId = 0;

const createEmptyChargeRow = () => ({
  id: `new-${Date.now()}-${nextEmptyChargeId++}`,
  description: "",
  sac: "",
  qty: "1",
  rate: "0",
  currency: "INR",
  exchangeRate: "1",
  gstRate: "18",
});

const createEmptyCharge = () => [createEmptyChargeRow()];
const MAX_CHARGE_ROWS = 200;

const ensureChargeRow = (rows = []) => rows.length ? rows : createEmptyCharge();

const isEmptyCharge = (row) => !String(row.description || "").trim()
  && !String(row.sac || "").trim()
  && (!String(row.rateText ?? row.rate ?? "").trim() || Number(row.rateText ?? row.rate) === 0);

const INITIAL_CHARGES = [
  { id: 1, description: "TERMINAL HANDLING CHARGES", sac: "996711", qty: "1", rate: "20500", currency: "INR", exchangeRate: "1", gstRate: "18" },
  { id: 2, description: "DOCUMENTATION CHARGES", sac: "996799", qty: "1", rate: "4000", currency: "INR", exchangeRate: "1", gstRate: "18" },
  { id: 3, description: "SEAL CHARGES", sac: "996799", qty: "1", rate: "850", currency: "INR", exchangeRate: "1", gstRate: "18" },
  { id: 4, description: "TOLL CHARGES", sac: "996799", qty: "1", rate: "1200", currency: "INR", exchangeRate: "1", gstRate: "18" },
  { id: 5, description: "MUC CHARGES", sac: "996799", qty: "1", rate: "200", currency: "INR", exchangeRate: "1", gstRate: "18" },
  { id: 6, description: "SEAWAY BL CHARGES", sac: "996799", qty: "1", rate: "1500", currency: "INR", exchangeRate: "1", gstRate: "18" },
];

const createDemoInvoice = (userId) => {
  const date = getCurrentDate();
  return {
    form: {
      ...createNewInvoiceForm(),
      proformaNo: `DEMO-${String(userId || "SAMPLE").slice(-12).toUpperCase()}`,
      blNo: "DEMO-BL-001",
      blDate: date,
      customerName: "Sample Imports Private Limited",
      customerAddress: "Unit 12, Trade Centre,\nNavi Mumbai, Maharashtra 400614",
      shipper: "Sample Imports Private Limited",
      shipperAddress: "Unit 12, Trade Centre,\nNavi Mumbai, Maharashtra 400614",
      portLoading: "Jebel Ali, UAE",
      portDischarge: "Nhava Sheva, India",
      volume: "1",
      containerType: "20' GP",
      containerNo: "DEMO1234567",
      vesselVoyage: "MV DEMO STAR / 026E",
      sailing: date,
      shippingBillNo: "DEMO-SB-001",
      shippingBillDate: date,
      cargoWeight: "18,500 KGS",
      cbm: "28.5",
    },
    charges: INITIAL_CHARGES.map((charge) => ({ ...charge })),
  };
};

const CURRENCY_STORAGE_KEY = "white-star-currency-rates";
const DEFAULT_CURRENCIES = [
  { code: "INR", name: "Indian Rupee", inrValue: "1" },
  { code: "USD", name: "US Dollar", inrValue: "" },
  { code: "AED", name: "UAE Dirham", inrValue: "" },
];
const GST_RATE_STORAGE_KEY = "white-star-gst-rates";
const ITEMS_STORAGE_KEY = "white-star-items";
const CUSTOMERS_STORAGE_KEY = "white-star-customers";
const BUYERS_STORAGE_KEY = "white-star-buyers";
const INITIAL_CUSTOMERS = [{
  id: 1,
  name: "IET LOGISTICS PRIVATE LIMITED",
  gstin: "27AAHCI3210J1ZQ",
  address: "FIRST FLOOR, FLAT NO 101 PLOT NO 131 T.P.S. III, AMAR 1 CHS LTD.\nFACTORY LANE, NEAR M K COLLEGE, BORIVALI WEST,\nMUMBAI, MUMBAI SUBURBAN, MAHARASHTRA, 400092",
  email: "",
  phone: "",
}];
const INITIAL_ITEMS = INITIAL_CHARGES.map(({ id, description, sac, rate, gstRate }) => ({
  id, description, sac, rate, gstRate,
}));
const WORKSPACE_PAGES = [
  { id: "invoice", label: "Invoice" },
  { id: "currencies", label: "Currencies" },
  { id: "rates", label: "Rates" },
  { id: "items", label: "Items" },
  { id: "shippers", label: "Shippers" },
  { id: "buyers", label: "Buyers" },
];

function accountStorageKey(key, userId) {
  return userId ? `${key}:${userId}` : key;
}

function loadCurrencySettings(userId, allowLegacyData) {
  try {
    const accountKey = accountStorageKey(CURRENCY_STORAGE_KEY, userId);
    const savedValue = window.localStorage.getItem(accountKey)
      ?? (allowLegacyData ? window.localStorage.getItem(CURRENCY_STORAGE_KEY) : null);
    const saved = JSON.parse(savedValue);
    if (!Array.isArray(saved)) return DEFAULT_CURRENCIES;
    if (saved.every((currency) => typeof currency === "string")) {
      return saved.map((code) => DEFAULT_CURRENCIES.find((currency) => currency.code === code) || { code, name: code, inrValue: "" });
    }
    return saved;
  } catch {
    return DEFAULT_CURRENCIES;
  }
}
const DEFAULT_GST_RATES = [0, 5, 12, 18, 28];
function loadStoredList(key, fallback, userId, allowLegacyData) {
  try {
    const accountKey = accountStorageKey(key, userId);
    const savedValue = window.localStorage.getItem(accountKey)
      ?? (allowLegacyData ? window.localStorage.getItem(key) : null);
    const saved = JSON.parse(savedValue);
    return Array.isArray(saved) ? saved : fallback;
  } catch {
    return fallback;
  }
}
function loadCustomers(userId, allowLegacyData) {
  const demoSeedKey = "white-star-demo-customer-seeded";
  try {
    const accountDataKey = accountStorageKey(CUSTOMERS_STORAGE_KEY, userId);
    const accountSeedKey = accountStorageKey(demoSeedKey, userId);
    const savedValue = window.localStorage.getItem(accountDataKey)
      ?? (allowLegacyData ? window.localStorage.getItem(CUSTOMERS_STORAGE_KEY) : null);
    const saved = JSON.parse(savedValue);
    const savedSeedValue = window.localStorage.getItem(accountSeedKey)
      ?? (allowLegacyData ? window.localStorage.getItem(demoSeedKey) : null);
    const demoSeeded = savedSeedValue === "true";
    window.localStorage.setItem(accountSeedKey, "true");
    if (!Array.isArray(saved) || (saved.length === 0 && !demoSeeded)) return INITIAL_CUSTOMERS;
    return saved.map((customer) => ({
      ...customer,
      phone: String(customer.phone || "").replace(/\D/g, "") === "07039640900" ? "" : customer.phone || "",
    }));
  } catch {
    return INITIAL_CUSTOMERS;
  }
}
const GSTIN_REGEX = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;
const SAC_REGEX = /^[0-9]{6}$/;
const round2 = (value) => Math.round((Number(value) + Number.EPSILON) * 100) / 100;
const money = (value) =>
  Number(value || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  });

const dateForPrint = (value) => {
  if (!value) return "";
  const [year, month, day] = value.split("-");
  return year && month && day ? `${month}/${day}/${year}` : value;
};

function numberToWordsUnderThousand(number) {
  const ones = ["", "ONE", "TWO", "THREE", "FOUR", "FIVE", "SIX", "SEVEN", "EIGHT", "NINE"];
  const teens = ["TEN", "ELEVEN", "TWELVE", "THIRTEEN", "FOURTEEN", "FIFTEEN", "SIXTEEN", "SEVENTEEN", "EIGHTEEN", "NINETEEN"];
  const tens = ["", "", "TWENTY", "THIRTY", "FORTY", "FIFTY", "SIXTY", "SEVENTY", "EIGHTY", "NINETY"];
  let n = Math.floor(number);
  const words = [];
  if (n >= 100) {
    words.push(`${ones[Math.floor(n / 100)]} HUNDRED`);
    n %= 100;
  }
  if (n >= 10 && n <= 19) words.push(teens[n - 10]);
  else {
    if (n >= 20) words.push(tens[Math.floor(n / 10)]);
    if (n % 10) words.push(ones[n % 10]);
  }
  return words.join(" ");
}

function amountInWords(amount) {
  const totalPaise = Math.round((Number(amount) + Number.EPSILON) * 100);
  const rupees = Math.floor(totalPaise / 100);
  const paise = totalPaise % 100;
  if (rupees === 0 && paise === 0) return "ZERO RUPEES ONLY";

  let n = rupees;
  const groups = [
    [10000000, "CRORE"],
    [100000, "LAKH"],
    [1000, "THOUSAND"],
    [100, "HUNDRED"],
  ];
  const words = [];
  groups.forEach(([value, label]) => {
    if (n >= value) {
      const count = Math.floor(n / value);
      words.push(`${numberToWordsUnderThousand(count)} ${label}`);
      n %= value;
    }
  });
  if (n) words.push(numberToWordsUnderThousand(n));
  let result = `RUPEES ${words.join(" ")}`;
  if (paise) result += ` AND ${numberToWordsUnderThousand(paise)} PAISE`;
  return `${result} ONLY`;
}

function invoiceLabel(invoice, index) {
  return invoice.form?.proformaNo?.trim() || `Invoice ${index + 1}`;
}

function invoiceFileName(invoice, index) {
  const form = invoice.form || {};
  const safePart = (value, fallback) => String(value || fallback)
    .trim()
    .replace(/[\\/:*?"<>|]/g, "-")
    .replace(/\s+/g, " ")
    .slice(0, 80);
  return [safePart(invoiceLabel(invoice, index), `Invoice ${index + 1}`), safePart(form.customerName, "Buyer"), safePart(form.date, "Date")].join("-");
}

function uniqueInvoicePdfFileName(invoice, index, usedNames) {
  const baseName = invoiceFileName(invoice, index);
  let name = baseName;
  let suffix = 2;
  while (usedNames.has(name.toLocaleLowerCase())) {
    name = `${baseName}-${suffix}`;
    suffix += 1;
  }
  usedNames.add(name.toLocaleLowerCase());
  return `${name}.pdf`;
}

function downloadBlob(blob, fileName) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  link.style.display = "none";
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function printInvoicePdfBlob(blob) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(blob);
    const frame = document.createElement("iframe");
    frame.title = "Invoice print";
    frame.setAttribute("aria-hidden", "true");
    frame.style.position = "fixed";
    frame.style.right = "0";
    frame.style.bottom = "0";
    frame.style.width = "1px";
    frame.style.height = "1px";
    frame.style.border = "0";
    frame.style.opacity = "0";

    let printStarted = false;
    let settled = false;
    const cleanup = () => {
      if (settled) return;
      settled = true;
      window.clearTimeout(cleanupTimer);
      frame.remove();
      URL.revokeObjectURL(url);
    };
    const cleanupTimer = window.setTimeout(() => {
      if (!printStarted) {
        cleanup();
        reject(new Error("The print-ready PDF did not load."));
        return;
      }
      cleanup();
    }, 5 * 60 * 1000);

    frame.addEventListener("load", () => {
      const frameWindow = frame.contentWindow;
      if (!frameWindow || typeof frameWindow.print !== "function") {
        cleanup();
        reject(new Error("This browser cannot print the generated invoice PDF."));
        return;
      }
      frameWindow.addEventListener("afterprint", cleanup, { once: true });
      try {
        frameWindow.focus();
        frameWindow.print();
        printStarted = true;
        resolve();
      } catch (error) {
        cleanup();
        reject(error);
      }
    }, { once: true });
    frame.addEventListener("error", () => {
      cleanup();
      reject(new Error("The print-ready PDF could not be loaded."));
    }, { once: true });
    frame.src = url;
    document.body.append(frame);
  });
}

function waitForInvoiceImages(invoicePage) {
  return Promise.all(Array.from(invoicePage.querySelectorAll("img")).map((image) => {
    if (image.complete) {
      if (image.naturalWidth > 0) return Promise.resolve();
      return Promise.reject(new Error(`Invoice image could not be loaded: ${image.alt || image.src}`));
    }
    return new Promise((resolve, reject) => {
      image.addEventListener("load", resolve, { once: true });
      image.addEventListener("error", () => reject(new Error(`Invoice image could not be loaded: ${image.alt || image.src}`)), { once: true });
    });
  }));
}

function getInvoiceCanvasTextStyle(element, documentRef) {
  const style = documentRef.defaultView.getComputedStyle(element);
  const fontSize = Number.parseFloat(style.fontSize) || 10;
  return {
    fontFamily: style.fontFamily,
    fontSize,
    fontWeight: style.fontWeight,
    fontStyle: style.fontStyle,
    color: style.color,
    lineHeight: Number.parseFloat(style.lineHeight) || fontSize * 1.25,
    letterSpacing: Number.parseFloat(style.letterSpacing) || 0,
    marginTop: Number.parseFloat(style.marginTop) || 0,
    marginBottom: Number.parseFloat(style.marginBottom) || 0,
  };
}

function createInvoiceContinuationHeader(source, header, titleStyle, detailStyle, invoiceNumber, invoiceDate, scale) {
  const top = header.top * scale;
  const left = header.left * scale;
  const width = header.width * scale;
  const height = header.height * scale;
  const titleHeight = Math.max(titleStyle.lineHeight, titleStyle.fontSize * 1.25) * scale;
  const detailHeight = Math.max(detailStyle.lineHeight, detailStyle.fontSize * 1.25) * scale;
  const titleMarginTop = titleStyle.marginTop * scale;
  const titleMarginBottom = titleStyle.marginBottom * scale;
  const bottomPadding = 2 * 96 / 25.4 * scale;
  const canvas = document.createElement("canvas");
  canvas.width = source.width;
  canvas.height = Math.ceil(top + height + titleMarginTop + titleHeight + titleMarginBottom + detailHeight + bottomPadding);
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Could not prepare the continued invoice header.");

  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(source, left, top, width, height, left, top, width, height);

  const titleY = top + height + titleMarginTop;
  context.fillStyle = titleStyle.color;
  context.font = `${titleStyle.fontStyle} ${titleStyle.fontWeight} ${titleStyle.fontSize * scale}px ${titleStyle.fontFamily}`;
  context.textAlign = "center";
  context.textBaseline = "middle";
  if ("letterSpacing" in context) context.letterSpacing = `${titleStyle.letterSpacing * scale}px`;
  context.fillText("TAX INVOICE - CONTINUED", canvas.width / 2, titleY + titleHeight / 2, width);

  const detailY = titleY + titleHeight + titleMarginBottom + detailHeight / 2;
  const horizontalPadding = 5 * 96 / 25.4 * scale;
  context.font = `${detailStyle.fontStyle} ${detailStyle.fontWeight} ${detailStyle.fontSize * scale}px ${detailStyle.fontFamily}`;
  context.textBaseline = "middle";
  if ("letterSpacing" in context) context.letterSpacing = `${detailStyle.letterSpacing * scale}px`;
  context.textAlign = "left";
  context.fillText(`Invoice No: ${invoiceNumber || "-"}`, left + horizontalPadding, detailY);
  context.textAlign = "right";
  context.fillText(`Invoice Date: ${invoiceDate || "-"}`, left + width - horizontalPadding, detailY);

  return canvas;
}

function drawInvoiceWatermark(context, width, height, watermark, scale) {
  if (!watermark?.text) return;
  context.save();
  context.translate(width / 2, height / 2);
  context.rotate(-32 * Math.PI / 180);
  context.globalAlpha = 0.065;
  context.fillStyle = watermark.style.color;
  context.font = `${watermark.style.fontStyle} ${watermark.style.fontWeight} ${watermark.style.fontSize * scale}px ${watermark.style.fontFamily}`;
  context.textAlign = "center";
  context.textBaseline = "middle";
  if ("letterSpacing" in context) context.letterSpacing = `${watermark.style.letterSpacing * scale}px`;
  context.fillText(watermark.text, 0, 0, width * 0.9);
  context.restore();
}

function sumInvoiceRowHeights(rowHeights, startIndex, endIndex) {
  return rowHeights.slice(startIndex, endIndex).reduce((total, height) => total + height, 0);
}

function paginateInvoiceContinuationRows(rowHeights, regularCapacity, finalCapacity, firstIndex) {
  const minimumPageCount = Math.ceil(rowHeights.length / 10);
  for (let pageCount = minimumPageCount; pageCount <= rowHeights.length; pageCount += 1) {
    const capacities = [
      ...Array.from({ length: pageCount - 1 }, () => regularCapacity),
      finalCapacity,
    ];
    const pages = [];
    let startIndex = 0;
    let failed = false;

    for (let pageIndex = 0; pageIndex < pageCount; pageIndex += 1) {
      const isFinalPage = pageIndex === pageCount - 1;
      const remainingHeight = sumInvoiceRowHeights(rowHeights, startIndex, rowHeights.length);
      if (isFinalPage) {
        if (rowHeights.length - startIndex > 10 || remainingHeight > capacities[pageIndex]) {
          failed = true;
          break;
        }
        pages.push({
          startIndex: firstIndex + startIndex,
          endIndex: firstIndex + rowHeights.length,
          includesFooter: true,
        });
        startIndex = rowHeights.length;
        break;
      }

      const futureCapacity = capacities.slice(pageIndex + 1).reduce((total, value) => total + value, 0);
      const pagesRemaining = pageCount - pageIndex;
      const targetHeight = remainingHeight / pagesRemaining;
      let bestEndIndex = -1;
      let bestDifference = Infinity;
      let currentHeight = 0;
      const maxEndIndex = Math.min(startIndex + 10, rowHeights.length);

      for (let endIndex = startIndex + 1; endIndex <= maxEndIndex; endIndex += 1) {
        currentHeight += rowHeights[endIndex - 1];
        if (currentHeight > capacities[pageIndex]) break;
        const rowsLeft = rowHeights.length - endIndex;
        const pagesLeft = pageCount - pageIndex - 1;
        if (rowsLeft < pagesLeft || sumInvoiceRowHeights(rowHeights, endIndex, rowHeights.length) > futureCapacity) continue;
        const difference = Math.abs(currentHeight - targetHeight);
        if (difference < bestDifference) {
          bestDifference = difference;
          bestEndIndex = endIndex;
        }
      }

      if (bestEndIndex < 0) {
        failed = true;
        break;
      }
      pages.push({
        startIndex: firstIndex + startIndex,
        endIndex: firstIndex + bestEndIndex,
        includesFooter: false,
      });
      startIndex = bestEndIndex;
    }

    if (!failed && startIndex === rowHeights.length) return pages;
  }

  throw new RangeError("Invoice rows and totals cannot fit on A4 pages at the current print dimensions.");
}

async function createInvoicePdfBlob(invoicePages, title, html2canvas, jsPDF) {
  const pages = Array.from(invoicePages);
  if (!pages.length) throw new Error("The invoice preview is not available.");
  const pdf = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4", compress: true });
  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();
  const canvasWidth = pageWidth * 96 / 25.4;
  const bottomMarginMm = 5;
  pdf.setProperties({ title });
  const renderedPageImages = [];

  for (const [pageIndex, invoicePage] of pages.entries()) {
    let clonedPageWidth = 0;
    let chargeRowRanges = [];
    let tableHeaderRange = null;
    let tableRange = null;
    let tableColumnRanges = [];
    let footerRange = null;
    let companyHeaderRange = null;
    let titleStyle = null;
    let detailStyle = null;
    let invoiceNumber = "";
    let invoiceDate = "";
    let watermark = null;
    const canvas = await html2canvas(invoicePage, {
      scale: 2,
      width: canvasWidth,
      useCORS: true,
      backgroundColor: "#ffffff",
      onclone: (clonedDocument) => {
        Array.from(clonedDocument.styleSheets).forEach((styleSheet) => {
          if (styleSheet.href && new URL(styleSheet.href, clonedDocument.baseURI).origin !== clonedDocument.location.origin) return;
          Array.from(styleSheet.cssRules).forEach((rule) => {
            if (!rule.media) return;
            const media = rule.media.mediaText.trim().toLowerCase();
            if (media.startsWith("print")) rule.media.mediaText = "all";
            if (media.startsWith("screen")) rule.media.mediaText = "not all";
          });
        });
        const clonedInvoicePage = clonedDocument.querySelectorAll(".invoice-page")[pageIndex];
        if (!clonedInvoicePage) return;
        const pageRect = clonedInvoicePage.getBoundingClientRect();
        const getRange = (element) => {
          const rect = element.getBoundingClientRect();
          return {
            top: rect.top - pageRect.top,
            bottom: rect.bottom - pageRect.top,
            left: rect.left - pageRect.left,
            right: rect.right - pageRect.left,
            width: rect.width,
            height: rect.height,
          };
        };
        clonedPageWidth = pageRect.width;
        chargeRowRanges = Array.from(clonedInvoicePage.querySelectorAll(".invoice-charges tbody tr"))
          .map((row) => getRange(row))
          .filter((range) => range.bottom > range.top);
        const table = clonedInvoicePage.querySelector(".invoice-charges");
        const tableHeader = table?.querySelector("thead");
        const firstVisibleRow = Array.from(table?.querySelectorAll("tbody tr") || [])
          .find((row) => row.getBoundingClientRect().height > 0);
        const footer = clonedInvoicePage.querySelector(".invoice-print-footer");
        const companyHeader = clonedInvoicePage.querySelector(".invoice-header");
        const invoiceTitle = clonedInvoicePage.querySelector(".invoice-title");
        const watermarkElement = clonedInvoicePage.querySelector(".invoice-company-watermark");
        if (table) tableRange = getRange(table);
        if (tableHeader) tableHeaderRange = getRange(tableHeader);
        if (firstVisibleRow) {
          tableColumnRanges = Array.from(firstVisibleRow.querySelectorAll("td")).map((cell) => getRange(cell));
        }
        if (footer) footerRange = getRange(footer);
        if (companyHeader) companyHeaderRange = getRange(companyHeader);
        if (invoiceTitle) titleStyle = getInvoiceCanvasTextStyle(invoiceTitle, clonedDocument);
        const detailRow = clonedInvoicePage.querySelector(".invoice-right-row");
        if (detailRow) detailStyle = getInvoiceCanvasTextStyle(detailRow, clonedDocument);
        const invoiceField = (label) => {
          const row = Array.from(clonedInvoicePage.querySelectorAll(".invoice-right-row"))
            .find((element) => element.querySelector("strong")?.textContent.trim() === label);
          return row?.querySelector("span")?.innerText.trim() || "";
        };
        invoiceNumber = invoiceField("Invoice No");
        invoiceDate = invoiceField("Invoice Date");
        if (watermarkElement) {
          watermark = {
            text: watermarkElement.textContent.trim(),
            style: getInvoiceCanvasTextStyle(watermarkElement, clonedDocument),
          };
          watermarkElement.style.visibility = "hidden";
        }
      },
    });
    if (!canvas.width || !canvas.height || !clonedPageWidth) throw new Error("The invoice preview could not be rendered.");
    if (!tableHeaderRange || !tableRange || !footerRange || !companyHeaderRange || !titleStyle || !detailStyle) {
      throw new Error("The invoice preview is missing layout details required for pagination.");
    }

    const scale = pageWidth / canvas.width;
    const pageSliceHeight = Math.floor(pageHeight / scale);
    if (pageSliceHeight < 1) throw new Error("The invoice preview is too large to paginate.");
    const canvasScale = canvas.width / clonedPageWidth;
    const rowRanges = chargeRowRanges.map((range) => ({
      top: range.top * canvasScale,
      bottom: range.bottom * canvasScale,
    }));
    const rowHeights = rowRanges.map((range, index) =>
      (rowRanges[index + 1]?.top || range.bottom) - range.top);
    const headerTop = tableHeaderRange.top * canvasScale;
    const headerHeight = tableHeaderRange.height * canvasScale;
    const footerTop = footerRange.top * canvasScale;
    const footerHeight = footerRange.height * canvasScale;
    const bottomMargin = bottomMarginMm * 96 / 25.4 * canvasScale;
    const continuationHeader = createInvoiceContinuationHeader(
      canvas,
      companyHeaderRange,
      titleStyle,
      detailStyle,
      invoiceNumber,
      invoiceDate,
      canvasScale,
    );
    const firstPageStart = rowRanges[0]?.top || headerTop + headerHeight;
    const firstPageCapacity = pageSliceHeight - firstPageStart - bottomMargin;
    const firstPageFinalCapacity = firstPageCapacity - footerHeight;
    const continuationCapacity = pageSliceHeight - continuationHeader.height - headerHeight - bottomMargin;
    const finalCapacity = continuationCapacity - footerHeight;
    let pageLayouts;

    if (rowHeights.length <= 10 && sumInvoiceRowHeights(rowHeights, 0, rowHeights.length) <= firstPageFinalCapacity) {
      pageLayouts = [{ startIndex: 0, endIndex: rowHeights.length, includesFooter: true }];
    } else {
      const maxFirstPageRows = rowHeights.length > 10 ? 10 : rowHeights.length;
      let firstPageEnd = 0;
      while (
        firstPageEnd < maxFirstPageRows
        && sumInvoiceRowHeights(rowHeights, 0, firstPageEnd + 1) <= firstPageCapacity
      ) {
        firstPageEnd += 1;
      }
      if (rowHeights.length <= 10 && firstPageEnd === rowHeights.length) {
        while (
          firstPageEnd > 0
          && (
            sumInvoiceRowHeights(rowHeights, 0, firstPageEnd - 1) > firstPageCapacity
            || sumInvoiceRowHeights(rowHeights, firstPageEnd - 1, rowHeights.length) > finalCapacity
          )
        ) {
          firstPageEnd -= 1;
        }
      }
      if (rowHeights.length > 0 && firstPageEnd === 0) {
        throw new RangeError("An invoice item row is too tall to fit on the first A4 page.");
      }
      pageLayouts = [{
        startIndex: 0,
        endIndex: firstPageEnd,
        includesFooter: false,
      }];
      if (firstPageEnd < rowHeights.length) {
        pageLayouts.push(...paginateInvoiceContinuationRows(
          rowHeights.slice(firstPageEnd),
          continuationCapacity,
          finalCapacity,
          firstPageEnd,
        ));
      } else {
        pageLayouts.push({
          startIndex: firstPageEnd,
          endIndex: firstPageEnd,
          includesFooter: true,
        });
      }
    }

    if (pageLayouts.length === 1 && canvas.height <= pageSliceHeight) {
      const pageCanvas = document.createElement("canvas");
      pageCanvas.width = canvas.width;
      pageCanvas.height = canvas.height;
      const context = pageCanvas.getContext("2d");
      if (!context) throw new Error("Could not prepare an invoice PDF page.");
      drawInvoiceWatermark(context, pageCanvas.width, pageCanvas.height, watermark, canvasScale);
      context.drawImage(canvas, 0, 0);
      renderedPageImages.push(pageCanvas.toDataURL("image/jpeg", 0.96));
      pageCanvas.width = 0;
      pageCanvas.height = 0;
    } else {
      for (const [layoutIndex, layout] of pageLayouts.entries()) {
        const pageCanvas = document.createElement("canvas");
        pageCanvas.width = canvas.width;
        pageCanvas.height = pageSliceHeight;
        const context = pageCanvas.getContext("2d");
        if (!context) throw new Error("Could not prepare an invoice PDF page.");
        context.fillStyle = "#ffffff";
        context.fillRect(0, 0, pageCanvas.width, pageCanvas.height);
        drawInvoiceWatermark(context, pageCanvas.width, pageCanvas.height, watermark, canvasScale);

        let tableBottom;
        if (layoutIndex === 0) {
          const contentBottom = layout.endIndex > layout.startIndex
            ? rowRanges[layout.endIndex - 1].bottom
            : headerTop + headerHeight;
          context.drawImage(canvas, 0, 0, canvas.width, contentBottom, 0, 0, canvas.width, contentBottom);
          tableBottom = contentBottom;
        } else {
          context.drawImage(continuationHeader, 0, 0);
          let rowDestinationTop = continuationHeader.height;
          if (layout.endIndex > layout.startIndex) {
            context.drawImage(
              canvas,
              0,
              headerTop,
              canvas.width,
              headerHeight,
              0,
              rowDestinationTop,
              canvas.width,
              headerHeight,
            );
            rowDestinationTop += headerHeight;
            const firstRow = rowRanges[layout.startIndex];
            const lastRow = rowRanges[layout.endIndex - 1];
            const rowHeight = lastRow.bottom - firstRow.top;
            context.drawImage(
              canvas,
              0,
              firstRow.top,
              canvas.width,
              rowHeight,
              0,
              rowDestinationTop,
              canvas.width,
              rowHeight,
            );
            rowDestinationTop += rowHeight;
          }
          tableBottom = rowDestinationTop;
        }

        const footerDestinationTop = pageSliceHeight - bottomMargin - footerHeight;
        const tableLeft = tableRange.left * canvasScale;
        const tableRight = (tableRange.left + tableRange.width) * canvasScale;
        if (layout.endIndex > layout.startIndex) {
          context.save();
          context.strokeStyle = "#666666";
          context.lineWidth = Math.max(1, canvasScale);
          context.beginPath();
          if (layout.includesFooter) {
            tableColumnRanges.forEach((range) => {
              const x = range.left * canvasScale;
              context.moveTo(x, tableBottom);
              context.lineTo(x, footerDestinationTop);
            });
            context.moveTo(tableRight, tableBottom);
            context.lineTo(tableRight, footerDestinationTop);
          } else {
            context.moveTo(tableLeft, tableBottom);
            context.lineTo(tableRight, tableBottom);
          }
          context.stroke();
          context.restore();
        }
        if (layout.includesFooter) {
          context.drawImage(
            canvas,
            0,
            footerTop,
            canvas.width,
            footerHeight,
            0,
            footerDestinationTop,
            canvas.width,
            footerHeight,
          );
        }
        renderedPageImages.push(pageCanvas.toDataURL("image/jpeg", 0.96));
        pageCanvas.width = 0;
        pageCanvas.height = 0;
      }
      continuationHeader.width = 0;
      continuationHeader.height = 0;
    }

    canvas.width = 0;
    canvas.height = 0;
  }

  renderedPageImages.forEach((image, index) => {
    if (index > 0) pdf.addPage();
    pdf.addImage(image, "JPEG", 0, 0, pageWidth, pageHeight, undefined, "FAST");
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(7);
    pdf.setTextColor(72, 79, 85);
    pdf.text(`Page ${index + 1} of ${renderedPageImages.length}`, pageWidth - 5, pageHeight - 2, { align: "right" });
  });

  return pdf.output("blob");
}

function normalizeInvoiceNumber(value) {
  return String(value || "").trim().toLocaleLowerCase();
}

export default function ProformaInvoice({ mode = "view", onHome, onLogout, user, invoiceId }) {
  const allowLegacyData = user?.role === "admin";
  const [form, setForm] = useState(() => createNewInvoiceForm());
  const [charges, setCharges] = useState(() => createEmptyCharge());
  const pendingDescriptionFocus = useRef(null);
  const exportQueueRef = useRef(null);
  const originalInvoiceRef = useRef(null);
  const printInProgressRef = useRef(false);
  const printHandlerRef = useRef(null);
  const [page, setPage] = useState("invoice");
  const [activeInvoiceId, setActiveInvoiceId] = useState(invoiceId || null);
  const [invoiceReady, setInvoiceReady] = useState(false);
  const [invoiceSaveError, setInvoiceSaveError] = useState("");
  const [savedInvoices, setSavedInvoices] = useState([]);
  const [invoiceExportStatus, setInvoiceExportStatus] = useState("");
  const [exportingInvoices, setExportingInvoices] = useState(false);
  const [invoicePrintStatus, setInvoicePrintStatus] = useState("");
  const invoiceBusy = exportingInvoices || Boolean(invoicePrintStatus);
  const [workspaceDataReady, setWorkspaceDataReady] = useState(false);
  const [currencySettings, setCurrencySettings] = useState(() => loadCurrencySettings(user?.id, allowLegacyData));
  const currencies = currencySettings.map((currency) => currency.code);
  const [gstRates, setGstRates] = useState(() => loadStoredList(GST_RATE_STORAGE_KEY, DEFAULT_GST_RATES, user?.id, allowLegacyData));
  const [items, setItems] = useState(() => loadStoredList(ITEMS_STORAGE_KEY, INITIAL_ITEMS, user?.id, allowLegacyData).map((item) => ({
    ...item,
    rate: String(item.rate ?? "0"),
    gstRate: String(item.gstRate ?? "18"),
  })));
  const [customers, setCustomers] = useState(() => loadCustomers(user?.id, allowLegacyData));
  const [buyers, setBuyers] = useState(() => loadStoredList(BUYERS_STORAGE_KEY, [], user?.id, allowLegacyData));
  const [errors, setErrors] = useState({});

  const handlePageSelection = async (value) => {
    if (value !== "logout") {
      setPage(value);
      return;
    }
    try {
      await onLogout?.();
    } catch (error) {
      console.error("Could not log out.", error);
      window.alert(error.message || "Could not log out. Please try again.");
    }
  };

  const selectInvoice = async (nextInvoiceId) => {
    if (!nextInvoiceId || nextInvoiceId === activeInvoiceId) return;
    try {
      const { invoice } = await getInvoice(nextInvoiceId);
      setForm(normalizeInvoiceForm(invoice.form));
      setCharges(ensureChargeRow(invoice.charges || []));
      setActiveInvoiceId(invoice.id);
      setInvoiceReady(true);
      setInvoiceSaveError("");
    } catch (error) {
      setInvoiceSaveError(`Invoice could not be loaded: ${error.message}`);
    }
  };

  const finishInvoiceExport = useCallback(() => {
    exportQueueRef.current = null;
    const original = originalInvoiceRef.current;
    originalInvoiceRef.current = null;
    if (original) {
      setForm(original.form);
      setCharges(original.charges);
      setActiveInvoiceId(original.activeInvoiceId);
    }
    setExportingInvoices(false);
  }, []);

  const exportAllInvoices = async () => {
    setInvoiceExportStatus("");
    setExportingInvoices(true);
    try {
      const { invoices } = await getInvoices();
      if (!invoices.length) {
        setInvoiceExportStatus("There are no invoices to export.");
        setExportingInvoices(false);
        return;
      }
      const [{ default: html2canvas }, { default: JSZip }, { jsPDF }] = await Promise.all([
        import("html2canvas"),
        import("jszip"),
        import("jspdf"),
      ]);
      originalInvoiceRef.current = { form, charges, activeInvoiceId };
      exportQueueRef.current = {
        invoices,
        index: 0,
        zip: new JSZip(),
        usedFileNames: new Set(),
        html2canvas,
        jsPDF,
      };
      setInvoiceExportStatus(`Preparing ${invoices.length} invoice PDFs…`);
      setForm(normalizeInvoiceForm(invoices[0].form));
      setCharges(ensureChargeRow(invoices[0].charges || []));
      setActiveInvoiceId(invoices[0].id);
    } catch (error) {
      console.error("Invoices could not be loaded for export.", error);
      setInvoiceExportStatus(error.message || "Invoices could not be exported.");
      setExportingInvoices(false);
    }
  };

  useEffect(() => {
    const queue = exportQueueRef.current;
    const invoice = queue?.invoices[queue.index];
    if (!invoice || activeInvoiceId !== invoice.id) return undefined;
    let cancelled = false;
    const exportCurrentInvoice = async () => {
      setInvoiceExportStatus(`Exporting invoice ${queue.index + 1} of ${queue.invoices.length}…`);
      try {
        if (document.fonts?.ready) await document.fonts.ready;
        await new Promise((resolve) => window.requestAnimationFrame(resolve));
        if (cancelled) return;
        const invoicePages = Array.from(document.querySelectorAll(".invoice-page"));
        if (!invoicePages.length) throw new Error("The invoice preview is not available.");
        await Promise.all(invoicePages.map(waitForInvoiceImages));
        if (cancelled) return;
        const fileName = invoiceFileName(invoice, queue.index);
        const pdfBlob = await createInvoicePdfBlob(invoicePages, fileName, queue.html2canvas, queue.jsPDF);
        if (cancelled) return;
        const invoiceFolder = queue.zip.folder("Invoices");
        if (!invoiceFolder) throw new Error("Could not create the invoice folder in the ZIP archive.");
        invoiceFolder.file(uniqueInvoicePdfFileName(invoice, queue.index, queue.usedFileNames), pdfBlob);
        queue.index += 1;
        if (queue.index < queue.invoices.length) {
          const nextInvoice = queue.invoices[queue.index];
          setForm(normalizeInvoiceForm(nextInvoice.form));
          setCharges(ensureChargeRow(nextInvoice.charges || []));
          setActiveInvoiceId(nextInvoice.id);
          return;
        }
        const zipBlob = await queue.zip.generateAsync({ type: "blob" });
        if (cancelled) return;
        const zipName = `Invoices-${new Date().toISOString().slice(0, 10)}.zip`;
        downloadBlob(zipBlob, zipName);
        const pdfLabel = queue.invoices.length === 1 ? "invoice PDF" : "invoice PDFs";
        setInvoiceExportStatus(`Exported ${queue.invoices.length} ${pdfLabel} to ${zipName}.`);
        finishInvoiceExport();
      } catch (error) {
        if (cancelled) return;
        console.error("Invoice export failed.", error);
        setInvoiceExportStatus(error.message || "Invoices could not be exported.");
        finishInvoiceExport();
      }
    };
    const timer = window.setTimeout(() => {
      void exportCurrentInvoice();
    }, 100);
    return () => {
      window.clearTimeout(timer);
      cancelled = true;
    };
  }, [activeInvoiceId, form, charges, finishInvoiceExport]);

  useEffect(() => {
    let active = true;
    const hydrate = (invoice) => {
      if (!active) return;
      setForm(normalizeInvoiceForm(invoice.form));
      setCharges(ensureChargeRow(invoice.charges || []));
      setActiveInvoiceId(invoice.id);
      setInvoiceReady(true);
    };

    if (invoiceId) {
      getInvoice(invoiceId).then(({ invoice }) => hydrate(invoice)).catch((error) => {
        console.error("Invoice could not be loaded.", error);
      });
    } else if (mode === "view") {
      const loadInvoices = async () => {
        try {
          const { invoices } = await getInvoices();
          if (!active) return;
          if (invoices.length) {
            setSavedInvoices(invoices);
            hydrate(invoices[0]);
            return;
          }

          let invoice;
          try {
            ({ invoice } = await createInvoice(createDemoInvoice(user?.id)));
          } catch (createError) {
            const { invoices: latestInvoices } = await getInvoices();
            if (!latestInvoices.length) throw createError;
            if (!active) return;
            setSavedInvoices(latestInvoices);
            hydrate(latestInvoices[0]);
            return;
          }

          if (!active) return;
          setSavedInvoices([invoice]);
          hydrate(invoice);
        } catch (error) {
          if (!active) return;
          console.error("Invoices could not be loaded or the demo invoice could not be created.", error);
          setInvoiceSaveError(`Invoices could not be loaded: ${error.message}`);
        }
      };
      void loadInvoices();
    } else {
      setInvoiceReady(true);
    }
    return () => { active = false; };
  }, [invoiceId, mode]);

  useEffect(() => {
    let active = true;
    loadWorkspaceData()
      .then((data) => {
        if (!active) return;
        if (data.initialized) {
          setCurrencySettings(data.currencies);
          setGstRates(data.rates);
          setItems(data.items.map((item) => ({ ...item, id: String(item.id) })));
          setCustomers(data.customers.map((customer) => ({ ...customer, id: String(customer.id) })));
          setBuyers((data.buyers || []).map((buyer) => ({ ...buyer, id: String(buyer.id) })));
        }
        setWorkspaceDataReady(true);
      })
      .catch((error) => {
        if (!active) return;
        console.error("Workspace data could not be loaded.", error);
      });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!workspaceDataReady) return undefined;
    const data = {
      currencies: currencySettings,
      rates: gstRates,
      items: items.map((item) => ({ ...item, id: String(item.id) })),
      customers: customers.map((customer) => ({ ...customer, id: String(customer.id) })),
      buyers: buyers.map((buyer) => ({ ...buyer, id: String(buyer.id) })),
    };
    const saveTimer = window.setTimeout(() => {
      saveWorkspaceData(data)
        .catch((error) => console.error("Workspace data could not be saved.", error));
    }, 350);
    return () => window.clearTimeout(saveTimer);
  }, [workspaceDataReady, currencySettings, gstRates, items, customers, buyers]);

  useEffect(() => {
    window.localStorage.setItem(accountStorageKey(CURRENCY_STORAGE_KEY, user?.id), JSON.stringify(currencySettings));
    setCharges((current) => current.map((charge) => {
      if (charge.currency === "INR") return charge.exchangeRate === "1" ? charge : { ...charge, exchangeRate: "1" };
      const configuredRate = currencySettings.find((currency) => currency.code === charge.currency)?.inrValue || "";
      return charge.exchangeRate === configuredRate ? charge : { ...charge, exchangeRate: configuredRate };
    }));
  }, [currencySettings, user?.id]);

  useEffect(() => {
    window.localStorage.setItem(accountStorageKey(GST_RATE_STORAGE_KEY, user?.id), JSON.stringify(gstRates));
  }, [gstRates, user?.id]);

  useEffect(() => {
    window.localStorage.setItem(accountStorageKey(ITEMS_STORAGE_KEY, user?.id), JSON.stringify(items));
  }, [items, user?.id]);

  useEffect(() => {
    window.localStorage.setItem(accountStorageKey(CUSTOMERS_STORAGE_KEY, user?.id), JSON.stringify(customers));
  }, [customers, user?.id]);

  useEffect(() => {
    window.localStorage.setItem(accountStorageKey(BUYERS_STORAGE_KEY, user?.id), JSON.stringify(buyers));
  }, [buyers, user?.id]);

  const saveWorkspaceDataNow = () => saveWorkspaceData({
    currencies: currencySettings,
    rates: gstRates,
    items: items.map((item) => ({ ...item, id: String(item.id) })),
    customers: customers.map((customer) => ({ ...customer, id: String(customer.id) })),
    buyers: buyers.map((buyer) => ({ ...buyer, id: String(buyer.id) })),
  });

  const useShipper = (shipper) => {
    setForm((current) => ({
      ...current,
      shipper: shipper.name,
      shipperAddress: shipper.address || "",
      customerGstin: shipper.gstin || "",
    }));
    setErrors((current) => ({
      ...current,
      customerGstin: "",
    }));
    setPage("invoice");
  };

  const useBuyer = (buyer) => {
    setForm((current) => ({
      ...current,
      customerName: buyer.name,
      customerAddress: buyer.address || "",
    }));
    setErrors((current) => ({
      ...current,
      customerName: "",
      customerAddress: "",
    }));
    setPage("invoice");
  };

  useEffect(() => {
    if (pendingDescriptionFocus.current === null) return;
    document.getElementById(`charge-description-${pendingDescriptionFocus.current}`)?.focus();
    pendingDescriptionFocus.current = null;
  }, [charges]);

  const updateField = (field) => (value) => {
    setForm((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: "" }));
  };

  const updateCharge = (id, field, value) => {
    setCharges((current) => current.map((charge) =>
      charge.id === id ? { ...charge, [field]: value } : charge
    ));
    setErrors((current) => ({ ...current, [`charge-${id}-${field}`]: "" }));
  };

  const updateChargeCurrency = (id, currency) => {
    const configuredRate = currency === "INR"
      ? "1"
      : currencySettings.find((item) => item.code === currency)?.inrValue || "";
    setCharges((current) => current.map((charge) =>
      charge.id === id
        ? { ...charge, currency, exchangeRate: configuredRate }
        : charge
    ));
    setErrors((current) => ({
      ...current,
      [`charge-${id}-currency`]: "",
      [`charge-${id}-exchangeRate`]: "",
    }));
  };

  const applyCatalogItem = (chargeId, item) => {
    const gstRateValue = [item.gstRate, item.taxRate, item.gst]
      .find((value) => value !== undefined && value !== null && String(value).trim() !== "");
    const rawGstRate = Number(gstRateValue);
    const gstRate = gstRateValue !== undefined && Number.isFinite(rawGstRate) && rawGstRate >= 0 && rawGstRate <= 100
      ? String(rawGstRate)
      : "18";
    setCharges((current) => current.map((charge) => charge.id === chargeId ? {
      ...charge,
      description: item.description,
      sac: item.sac,
      rate: item.rate,
      gstRate,
    } : charge));
    setErrors((current) => {
      const next = { ...current };
      ["description", "sac", "rate", "gstRate"].forEach((field) => delete next[`charge-${chargeId}-${field}`]);
      return next;
    });
  };

  const addCharge = () => {
    if (charges.length >= MAX_CHARGE_ROWS) return;
    const charge = createEmptyChargeRow();
    pendingDescriptionFocus.current = charge.id;
    setCharges((current) => current.length >= MAX_CHARGE_ROWS ? current : [...current, charge]);
  };

  const removeCharge = (id) => {
    if (charges.length <= 1) return;
    setCharges((current) => current.filter((charge) => charge.id !== id));
    if (pendingDescriptionFocus.current === id) pendingDescriptionFocus.current = null;
    setErrors((current) => Object.fromEntries(
      Object.entries(current).filter(([field]) => !field.startsWith(`charge-${id}-`))
    ));
  };

  const calculatedCharges = useMemo(() => charges.map((charge) => {
    const qty = Number(charge.qty) || 0;
    const rate = Number(charge.rate) || 0;
    const exchangeRate = Number(charge.exchangeRate) || 0;
    const gstRate = Number(charge.gstRate) || 0;
    const amount = round2(round2(qty * rate) * exchangeRate);
    const tax = round2(amount * gstRate / 100);
    const cgst = form.taxMode === "intra" ? round2(tax / 2) : 0;
    const sgst = form.taxMode === "intra" ? round2(tax - cgst) : 0;
    const igst = form.taxMode === "inter" ? tax : 0;
    return { ...charge, qty, rate, rateText: charge.rate, exchangeRate, gstRate, amount, cgst, sgst, igst, total: round2(amount + cgst + sgst + igst) };
  }), [charges, form.taxMode]);

  const totals = useMemo(() => calculatedCharges.reduce((acc, row) => ({
    taxable: round2(acc.taxable + row.amount),
    cgst: round2(acc.cgst + row.cgst),
    sgst: round2(acc.sgst + row.sgst),
    igst: round2(acc.igst + row.igst),
    total: round2(acc.total + row.total),
  }), { taxable: 0, cgst: 0, sgst: 0, igst: 0, total: 0 }), [calculatedCharges]);

  const taxSummary = useMemo(() => {
    const grouped = new Map();
    calculatedCharges.filter((row) => !isEmptyCharge(row)).forEach((row) => {
      const key = `${row.sac}-${row.gstRate}`;
      const existing = grouped.get(key) || { sac: row.sac, gstRate: row.gstRate, taxable: 0, cgst: 0, sgst: 0, igst: 0, tax: 0 };
      existing.taxable = round2(existing.taxable + row.amount);
      existing.cgst = round2(existing.cgst + row.cgst);
      existing.sgst = round2(existing.sgst + row.sgst);
      existing.igst = round2(existing.igst + row.igst);
      existing.tax = round2(existing.tax + row.cgst + row.sgst + row.igst);
      grouped.set(key, existing);
    });
    return [...grouped.values()];
  }, [calculatedCharges]);

  const validate = () => {
    const next = {};
    if (!form.proformaNo.trim()) next.proformaNo = "Invoice number is required.";
    if (!form.date) next.date = "Invoice date is required.";
    if (!form.customerName.trim()) next.customerName = "Buyer name is required.";
    if (!form.customerAddress.trim()) next.customerAddress = "Buyer address is required.";
    if (String(form.volume).trim() && (!Number.isFinite(Number(form.volume)) || Number(form.volume) <= 0)) next.volume = "Volume must be greater than 0.";
    if (form.containerNo.trim() && !/^[A-Z]{4}\d{7}$/i.test(form.containerNo.trim())) next.containerNo = "Use a 4-letter owner code followed by 7 digits, or leave blank.";
    if (form.customerGstin.trim() && !GSTIN_REGEX.test(form.customerGstin.trim().toUpperCase())) {
      next.customerGstin = "Enter a valid 15-character GSTIN, or leave it blank.";
    }
    if (!charges.some((row) => !isEmptyCharge(row))) {
      next.charges = "Add at least one completed charge.";
    }
    calculatedCharges.forEach((row) => {
      if (isEmptyCharge(row)) return;
      if (!row.description.trim()) next[`charge-${row.id}-description`] = "Description is required.";
      if (!SAC_REGEX.test(row.sac.trim())) next[`charge-${row.id}-sac`] = "SAC must contain 6 digits.";
      const rawQty = Number(row.qty);
      const rawRate = Number(row.rate);
      const rawExchangeRate = Number(row.exchangeRate);
      const rawGstRate = Number(row.gstRate);
      if (!currencies.includes(row.currency)) next[`charge-${row.id}-currency`] = "Select a supported currency.";
      if (String(row.qty).trim() === "" || !Number.isFinite(rawQty) || rawQty <= 0) next[`charge-${row.id}-qty`] = "Quantity must be greater than 0.";
      if (String(row.rate).trim() === "" || !Number.isFinite(rawRate) || rawRate < 0) next[`charge-${row.id}-rate`] = "Enter a valid rate of 0 or more.";
      if (String(row.exchangeRate).trim() === "" || !Number.isFinite(rawExchangeRate) || rawExchangeRate <= 0) next[`charge-${row.id}-exchangeRate`] = `Set the INR value for ${row.currency} in Currencies settings.`;
      if (String(row.gstRate).trim() === "" || !Number.isFinite(rawGstRate) || rawGstRate < 0 || rawGstRate > 100) next[`charge-${row.id}-gstRate`] = "GST rate must be between 0 and 100.";
    });
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handlePrint = async () => {
    if (printInProgressRef.current || exportingInvoices) return;
    if (!validate()) return;
    printInProgressRef.current = true;
    setInvoicePrintStatus("Saving invoice and preparing the print dialog…");
    setInvoiceSaveError("");
    try {
      const { invoices } = await getInvoices();
      const invoiceNumber = normalizeInvoiceNumber(form.proformaNo);
      const duplicate = invoices.find((invoice) => invoice.id !== activeInvoiceId
        && normalizeInvoiceNumber(invoice.form?.proformaNo) === invoiceNumber);
      if (duplicate) {
        setErrors((current) => ({
          ...current,
          proformaNo: "This invoice number already exists. Open that invoice to update it.",
        }));
        return;
      }
      const result = activeInvoiceId
        ? await saveInvoice(activeInvoiceId, { form, charges })
        : await createInvoice({ form, charges });
      const savedInvoiceId = result.invoice?.id;
      if (savedInvoiceId) {
        setActiveInvoiceId(savedInvoiceId);
        setInvoiceReady(true);
      }
      setInvoicePrintStatus("Invoice saved. Preparing the print dialog…");
      if (document.fonts?.ready) await document.fonts.ready;
      await new Promise((resolve) => window.requestAnimationFrame(() => window.requestAnimationFrame(resolve)));
      const invoicePages = Array.from(document.querySelectorAll(".invoice-page"));
      if (!invoicePages.length) throw new Error("The invoice preview is not available.");
      await Promise.all(invoicePages.map(waitForInvoiceImages));
      const [{ default: html2canvas }, { jsPDF }] = await Promise.all([
        import("html2canvas"),
        import("jspdf"),
      ]);
      const fileName = invoiceFileName({ form, charges }, 0);
      const pdfBlob = await createInvoicePdfBlob(invoicePages, fileName, html2canvas, jsPDF);
      setInvoicePrintStatus("Opening the print dialog…");
      if (window.desktopPrint?.printInvoicePdf) {
        const printResult = await window.desktopPrint.printInvoicePdf(await pdfBlob.arrayBuffer());
        if (printResult.cancelled) return;
        if (!printResult.success) throw new Error("The invoice could not be printed.");
      } else {
        await printInvoicePdfBlob(pdfBlob);
      }
    } catch (error) {
      console.error("Invoice could not be prepared for printing.", error);
      setInvoiceSaveError(`Invoice could not be prepared for printing: ${error.message}`);
    } finally {
      printInProgressRef.current = false;
      setInvoicePrintStatus("");
    }
  };

  const validationLabel = (key) => {
    const chargeError = key.match(/^charge-(\d+)-(.+)$/);
    if (chargeError) {
      const rowNumber = charges.findIndex((charge) => String(charge.id) === chargeError[1]) + 1;
      const fieldLabels = {
        description: "Description",
        sac: "SAC code",
        qty: "Quantity",
        rate: "Rate",
        currency: "Currency",
        exchangeRate: "INR exchange rate",
        gstRate: "GST rate",
      };
      return `Charge ${rowNumber || ""} ${fieldLabels[chargeError[2]] || chargeError[2]}`.trim();
    }

    return ({
      proformaNo: "Invoice number",
      date: "Invoice date",
      customerName: "Buyer name",
      customerAddress: "Buyer address",
      customerGstin: "Shipper GSTIN",
      volume: "Volume",
      containerNo: "Container number",
      charges: "Invoice charges",
    })[key] || key;
  };

  const handleManagementArrowNavigation = (event) => {
    if (page === "invoice" || (event.key !== "ArrowUp" && event.key !== "ArrowDown")) return;
    const field = event.target;
    if (!field.matches?.("input, textarea") || field.disabled || field.readOnly) return;
    const managementPage = field.closest(".management-page");
    if (!managementPage) return;

    const fields = Array.from(managementPage.querySelectorAll("input:not(:disabled), textarea:not(:disabled)"))
      .filter((entry) => entry.getClientRects().length > 0);
    const nextField = fields[fields.indexOf(field) + (event.key === "ArrowUp" ? -1 : 1)];
    event.preventDefault();
    nextField?.focus();
  };

  const handleWorkspaceShortcut = (event) => {
    if (!event.ctrlKey || event.altKey || event.metaKey || event.repeat || invoiceBusy) return;
    const key = event.key.toLowerCase();
    if (key === "p") {
      event.preventDefault();
      handlePrint();
      return;
    }
    const nextPage = key === "i"
      ? (event.shiftKey ? "items" : "invoice")
      : ({ c: "currencies", r: "rates", s: "shippers", b: "buyers" })[key];
    if (!nextPage) return;

    event.preventDefault();
    setPage(nextPage);
  };

  useEffect(() => {
    printHandlerRef.current = handlePrint;
  });

  useEffect(() => {
    if (typeof window.desktopPrint?.onShortcut !== "function") return undefined;
    return window.desktopPrint.onShortcut((shortcut) => {
      if (shortcut === "print") printHandlerRef.current?.();
    });
  }, []);

  return (
    <div className="bill-app" aria-busy={invoiceBusy} onKeyDownCapture={(event) => {
      handleWorkspaceShortcut(event);
      handleManagementArrowNavigation(event);
    }}>
      <header className="bill-toolbar">
        {page === "invoice" && <div className="toolbar-brand">
          <span className="toolbar-eyebrow">IET LOGISTICS</span>
          <h1>{mode === "create" ? "Create invoice" : "Billing workspace"}</h1>
          <p>Create, review, and print invoices</p>
        </div>}
        <div className="toolbar-actions">
          {page === "invoice" && onHome && <button type="button" className="btn btn-light" onClick={onHome} disabled={invoiceBusy}>Back to Home</button>}
          <label className="page-navigation">
            <select className="page-nav-select" aria-label="Select a workspace page" value={page} onChange={(event) => handlePageSelection(event.target.value)} disabled={invoiceBusy}>
              {WORKSPACE_PAGES.map((workspacePage) => <option key={workspacePage.id} value={workspacePage.id}>{workspacePage.label}</option>)}
              <option value="logout">Log out</option>
            </select>
          </label>
          {page === "invoice" && mode === "view" && savedInvoices.length > 0 && <label className="invoice-navigation">
            <span>My invoices</span>
            <select aria-label="Choose one of your invoices" value={activeInvoiceId || ""} onChange={(event) => selectInvoice(event.target.value)} disabled={invoiceBusy}>
              {savedInvoices.map((invoice, index) => <option key={invoice.id} value={invoice.id}>{invoiceLabel(invoice, index)}</option>)}
            </select>
          </label>}
          {page === "invoice" && mode === "view" && <button type="button" className="btn btn-light" onClick={exportAllInvoices} disabled={invoiceBusy}>{exportingInvoices ? "Exporting…" : "Export all"}</button>}
          {page === "invoice" && <button type="button" className="btn btn-primary" onClick={handlePrint} disabled={invoiceBusy}>{invoicePrintStatus ? "Processing…" : "Print / Save PDF"}</button>}
        </div>
      </header>

      {invoiceSaveError && <div className="invoice-save-error" role="alert">{invoiceSaveError}</div>}
      {invoiceExportStatus && <p className="invoice-export-status" role="status">{invoiceExportStatus}</p>}
      {invoicePrintStatus && <p className="invoice-print-status screen-only" role="status" aria-live="polite">{invoicePrintStatus}</p>}

      {page === "invoice" && Object.values(errors).some(Boolean) && (
        <div className="invoice-validation-summary" role="alert">
          <strong>Fix these issues before printing:</strong>
          <ul>{Object.entries(errors).filter(([, error]) => Boolean(error)).map(([key, error]) => (
            <li key={key}><strong>{validationLabel(key)}:</strong> {error}</li>
          ))}</ul>
        </div>
      )}

      {page === "invoice" ? <div className="bill-workspace preview-mode" inert={invoiceBusy}>
        <PreviewPage
          COMPANY={COMPANY}
          form={form}
          dateForPrint={dateForPrint}
          calculatedCharges={calculatedCharges}
          money={money}
          totals={totals}
          amountInWords={amountInWords}
          taxSummary={taxSummary}
          currencies={currencies}
          currencySettings={currencySettings}
          gstRates={gstRates}
          items={items}
          customers={customers}
          buyers={buyers}
          errors={errors}
          updateField={updateField}
          updateCharge={updateCharge}
          updateChargeCurrency={updateChargeCurrency}
          onSelectShipper={useShipper}
          onSelectBuyer={useBuyer}
          applyCatalogItem={applyCatalogItem}
          addCharge={addCharge}
          removeCharge={removeCharge}
          canAddCharge={calculatedCharges.length < MAX_CHARGE_ROWS}
          canRemoveCharge={calculatedCharges.length > 1}
        />
      </div> : page === "currencies" ? <CurrencyPage
        currencies={currencySettings}
        onCurrenciesChange={setCurrencySettings}
        inUseCurrencies={[...new Set(charges.map((charge) => charge.currency))]}
        onSave={saveWorkspaceDataNow}
      /> : page === "rates" ? <RatePage
        rates={gstRates}
        onChange={setGstRates}
        inUseRates={[...charges.map((charge) => Number(charge.gstRate)), ...items.map((item) => Number(item.gstRate))]}
        onSave={saveWorkspaceDataNow}
      />
        : page === "items" ? <ItemsPage items={items} gstRates={gstRates} onChange={setItems} onSave={saveWorkspaceDataNow} />
          : page === "shippers" ? <CustomersPage customers={customers} onChange={setCustomers} onUseCustomer={useShipper} onSaveCustomers={saveWorkspaceDataNow} directoryName="Shipper" />
            : page === "buyers" ? <CustomersPage customers={buyers} onChange={setBuyers} onUseCustomer={useBuyer} onSaveCustomers={saveWorkspaceDataNow} directoryName="Buyer" />
              : null}


    </div>
  );
}
