import React from 'react'
import ietGearLogo from "../asserts/iet-gear-logo.png";

const formatQuantity = (value) => Number(value || 0).toLocaleString("en-IN", {
  maximumFractionDigits: 3,
});

const formatContainerType = (value) => String(value || "")
  .replace(/^(\d+)'?\s*GP$/i, "$1FT")
  .replace(/['\s]/g, "");

const removeInvoiceAddressEmail = (value, email) => {
  const address = String(value || "");
  if (!email) return address;

  const emailSuffix = ` Email: ${email}`;
  if (address.endsWith(emailSuffix)) return address.slice(0, -emailSuffix.length);
  if (address === `Email: ${email}`) return "";
  return address;
};

const addInvoiceAddressEmail = (value, email) => {
  const address = removeInvoiceAddressEmail(value, email);
  if (!email) return address;

  const lineBreak = address.lastIndexOf("\n");
  const prefix = lineBreak < 0 ? "" : address.slice(0, lineBreak + 1);
  const lastLine = (lineBreak < 0 ? address : address.slice(lineBreak + 1)).trimEnd();
  return `${prefix}${[lastLine, `Email: ${email}`].filter(Boolean).join(" ")}`;
};

const formatRate = (value) => {
  const rawValue = String(value ?? "").trim();
  if (!rawValue) return "";
  const [whole, fraction] = rawValue.replace(/,/g, "").split(".");
  const wholeNumber = Number(whole);
  if (!Number.isFinite(wholeNumber)) return rawValue;
  const groupedWhole = wholeNumber.toLocaleString("en-IN", { maximumFractionDigits: 0 });
  return `${groupedWhole}.${fraction || "00"}`;
};

const normalizeDateInput = (value) => {
  const rawValue = String(value ?? "").trim();
  const match = rawValue.match(/^(\d{1,2})[./\s-](\d{1,2})[./\s-](\d{4})$/);
  if (!match) return rawValue;

  const [, monthText, dayText, yearText] = match;
  const month = Number(monthText);
  const day = Number(dayText);
  const year = Number(yearText);
  const leapYear = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  const daysInMonth = [31, leapYear ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  if (month < 1 || month > 12 || day < 1 || day > daysInMonth[month - 1]) return rawValue;

  return `${yearText}-${monthText.padStart(2, "0")}-${dayText.padStart(2, "0")}`;
};

function focusInvoiceField(currentTarget, direction = 1) {
  const previewColumn = currentTarget.closest(".preview-column");
  if (!previewColumn) return;

  const fields = Array.from(previewColumn.querySelectorAll(
    '.invoice-page input:not([type="hidden"]), .invoice-page textarea, .invoice-page select, .invoice-page [role="textbox"][tabindex="0"]'
  ));
  const nextField = fields[fields.indexOf(currentTarget) + direction];
  if (!nextField) return;

  currentTarget.blur();
  window.requestAnimationFrame(() => {
    if (previewColumn.contains(nextField)) nextField.focus();
  });
}

function focusNextChargeRow(currentTarget) {
  const currentRow = currentTarget.closest("tr");
  const previewColumn = currentRow?.closest(".preview-column");
  if (!currentRow || !previewColumn) return;

  const chargeRows = Array.from(previewColumn.querySelectorAll(".invoice-charges tbody tr"))
    .filter((row) => row.querySelector('[id^="charge-description-"]'));
  const rowIndex = chargeRows.indexOf(currentRow);
  chargeRows[rowIndex + 1]?.querySelector('[id^="charge-description-"]')?.focus();
}

function handleInvoiceFieldKeyDown(event) {
  const { key, currentTarget } = event;
  const isSelect = currentTarget.tagName === "SELECT";
  const hasCaret = typeof currentTarget.selectionStart === "number";

  if (key === "Enter") {
    event.preventDefault();
    focusInvoiceField(currentTarget, 1);
  } else if (key === "ArrowDown" && !isSelect) {
    event.preventDefault();
    focusInvoiceField(currentTarget, 1);
  } else if (key === "ArrowUp" && !isSelect) {
    event.preventDefault();
    focusInvoiceField(currentTarget, -1);
  } else if (key === "ArrowRight" && hasCaret) {
    const atEnd = currentTarget.selectionStart === currentTarget.value.length
      && currentTarget.selectionEnd === currentTarget.value.length;
    if (atEnd) {
      event.preventDefault();
      focusInvoiceField(currentTarget, 1);
    }
  } else if (key === "ArrowLeft" && hasCaret) {
    const atStart = currentTarget.selectionStart === 0 && currentTarget.selectionEnd === 0;
    if (atStart) {
      event.preventDefault();
      focusInvoiceField(currentTarget, -1);
    }
  }
}

function PartyPicker({ value, parties, partyName, addressClass, error, onChange, onSelectParty }) {
  const [editing, setEditing] = React.useState(false);
  const [query, setQuery] = React.useState(value || "");
  const [activeIndex, setActiveIndex] = React.useState(0);
  const inputRef = React.useRef(null);
  const startingValue = React.useRef(value || "");
  const matches = query.trim()
    ? parties.filter((party) => party.name?.toLowerCase().includes(query.trim().toLowerCase())).slice(0, 7)
    : parties.slice(0, 7);

  React.useEffect(() => {
    if (!editing) setQuery(value || "");
  }, [value, editing]);

  React.useEffect(() => {
    if (editing) inputRef.current?.focus();
  }, [editing]);

  const selectParty = (party) => {
    const invoicePage = inputRef.current?.closest(".invoice-page");
    onSelectParty(party);
    setQuery(party.name);
    setEditing(false);
    window.requestAnimationFrame(() => invoicePage?.querySelector(`.${addressClass}`)?.focus());
  };

  const handleKeyDown = (event) => {
    if (event.key === "Escape") {
      onChange(startingValue.current);
      setQuery(startingValue.current);
      setEditing(false);
    } else if (event.key === "ArrowDown" && matches.length) {
      event.preventDefault();
      setActiveIndex((current) => (current + 1) % matches.length);
    } else if (event.key === "ArrowUp" && matches.length) {
      event.preventDefault();
      setActiveIndex((current) => (current - 1 + matches.length) % matches.length);
    } else if (event.key === "Enter" && matches.length) {
      event.preventDefault();
      selectParty(matches[activeIndex] || matches[0]);
    } else if (event.key === "Enter" || event.key === "ArrowDown") {
      handleInvoiceFieldKeyDown(event);
    } else if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      handleInvoiceFieldKeyDown(event);
    }
  };

  return editing ? <>
    <span className="customer-picker screen-only">
      <input
        ref={inputRef}
        className={`direct-editable-input${error ? " has-error" : ""}`}
        aria-label={`${partyName} name`}
        aria-autocomplete="list"
        aria-expanded={matches.length > 0}
        aria-invalid={Boolean(error)}
        value={query}
        onFocus={() => { startingValue.current = value || ""; }}
        onChange={(event) => { setQuery(event.target.value); setActiveIndex(0); onChange(event.target.value); }}
        onBlur={() => setEditing(false)}
        onKeyDown={handleKeyDown}
      />
      {matches.length > 0 && <span className="customer-suggestions" role="listbox">
        {matches.map((party, index) => <button
          type="button"
          role="option"
          aria-selected={index === activeIndex}
          className={index === activeIndex ? "is-active" : ""}
          key={party.id}
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => selectParty(party)}
        ><strong>{party.name}</strong><span>{party.gstin || "No GSTIN"}</span></button>)}
      </span>}
    </span>
    <span className="direct-editable print-only">{query}</span>
  </> : <span
    className={`direct-editable${error ? " has-error" : ""}`}
    role="textbox"
    aria-label={`Edit ${partyName.toLowerCase()} name`}
    aria-invalid={Boolean(error)}
    data-empty={!value ? "true" : "false"}
    tabIndex={0}
    onClick={() => setEditing(true)}
    onFocus={() => setEditing(true)}
    onKeyDown={(event) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        setEditing(true);
      }
    }}
  >{value || ""}</span>;
}

function DescriptionPicker({ chargeId, value, items, error, onChange, onSelectItem }) {
  const [editing, setEditing] = React.useState(false);
  const [draft, setDraft] = React.useState(value || "");
  const [activeIndex, setActiveIndex] = React.useState(0);
  const inputRef = React.useRef(null);
  const skipBlurCommit = React.useRef(false);
  const matches = items.filter((item) => !draft.trim()
    || item.description?.toLowerCase().includes(draft.trim().toLowerCase()));

  React.useEffect(() => {
    if (!editing) setDraft(value || "");
  }, [value, editing]);

  React.useEffect(() => {
    if (editing) inputRef.current?.focus();
  }, [editing]);

  const commit = () => {
    const normalizedDraft = draft.trim().toLowerCase();
    const exactItem = items.find((item) => item.description?.trim().toLowerCase() === normalizedDraft);
    if (normalizedDraft && exactItem) {
      onSelectItem(exactItem);
      setDraft(exactItem.description);
      setEditing(false);
      return;
    }
    onChange(draft.trim());
    setEditing(false);
  };

  const selectItem = (item) => {
    skipBlurCommit.current = true;
    onSelectItem(item);
    setDraft(item.description);
    setEditing(false);
    if (inputRef.current) focusInvoiceField(inputRef.current, 2);
  };

  if (!editing) {
    return <>
      <span id={`charge-description-${chargeId}`} className={`direct-editable screen-only${error ? " has-error" : ""}`} role="textbox" tabIndex={0} aria-label="Edit charge description" onFocus={() => setEditing(true)} onClick={() => setEditing(true)} onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          setEditing(true);
        }
      }}>{value || ""}</span>
      <span className="description-print-text">{value || ""}</span>
    </>;
  }

  return <>
    <span className="description-picker screen-only"><input
      ref={inputRef}
      className={`description-picker-input${error ? " has-error" : ""}`}
      aria-label="Type a charge description"
      aria-invalid={Boolean(error)}
      value={draft}
      onChange={(event) => {
        const nextDraft = event.target.value;
        setDraft(nextDraft);
        setActiveIndex(0);
        const exactItem = items.find((item) => item.description?.trim().toLowerCase() === nextDraft.trim().toLowerCase());
        if (nextDraft.trim() && exactItem) {
          onSelectItem(exactItem);
          setDraft(exactItem.description);
          setEditing(false);
        }
      }}
      onBlur={() => {
        if (skipBlurCommit.current) {
          skipBlurCommit.current = false;
          return;
        }
        commit();
      }}
      onKeyDown={(event) => {
        if (event.key === "ArrowUp") {
          event.preventDefault();
          focusInvoiceField(event.currentTarget, -1);
        } else if (event.key === "ArrowDown" && matches.length) {
          event.preventDefault();
          setActiveIndex((current) => (current + 1) % matches.length);
        } else if (event.key === "Enter") {
          event.preventDefault();
          if (matches.length) selectItem(matches[activeIndex] || matches[0]);
          else {
            commit();
            focusInvoiceField(event.currentTarget, 1);
          }
        } else if (event.key === "Escape") {
          setDraft(value || "");
          setEditing(false);
        }
      }}
    />
      {matches.length > 0 && <span className="description-suggestions" role="listbox" aria-label="Choose an item or charge">
        {matches.map((item, index) => <button type="button" role="option" aria-selected={index === activeIndex} className={index === activeIndex ? "is-active" : ""} key={item.id} onMouseDown={(event) => event.preventDefault()} onClick={() => selectItem(item)}><strong>{item.description}</strong><span>SAC {item.sac} · Rate {item.rate ?? "0"} INR · GST {item.gstRate ?? "18"}%</span></button>)}
      </span>}
    </span><span className="description-print-text">{value || draft}</span>
  </>;
}

function EditableText({ value, onChange, className = "", multiline = false, numeric = false, error, onEnter }) {
  const [editing, setEditing] = React.useState(false);
  const [draft, setDraft] = React.useState(value ?? "");
  const inputRef = React.useRef(null);
  const startingValueRef = React.useRef(value ?? "");

  React.useEffect(() => {
    if (!editing) setDraft(value ?? "");
  }, [value, editing]);

  React.useEffect(() => {
    if (editing) {
      inputRef.current?.focus();
      inputRef.current?.setSelectionRange(inputRef.current.value.length, inputRef.current.value.length);
    }
  }, [editing]);

  React.useEffect(() => {
    if (!editing || !inputRef.current) return;
    const input = inputRef.current;
    const text = draft || "";
    const canvas = document.createElement("canvas");
    const context = canvas.getContext("2d");
    const styles = window.getComputedStyle(input);
    context.font = `${styles.fontSize} ${styles.fontFamily}`;
    const measuredWidth = Math.ceil(context.measureText(text || " ").width);
    const minimumWidth = multiline ? (className ? 300 : 160) : 90;
    const maximumWidth = multiline ? (className ? 520 : 360) : 260;
    input.style.width = `${Math.min(maximumWidth, Math.max(minimumWidth, measuredWidth + 24))}px`;
  }, [draft, editing, multiline]);

  const handleChange = (event) => {
    const nextValue = event.currentTarget.value;
    setDraft(nextValue);
    onChange(nextValue);
  };

  const commit = (event) => {
    const nextValue = event.currentTarget.value.trim();
    if (!numeric) onChange(nextValue);
    else if (nextValue === "") onChange("");
    else if (Number.isFinite(Number(nextValue))) onChange(String(Number(nextValue)));
    setEditing(false);
  };

  const startEditing = () => {
    startingValueRef.current = value ?? "";
    setDraft(startingValueRef.current);
    setEditing(true);
  };

  const handleKeyDown = (event) => {
    if (event.key === "Escape") {
      onChange(startingValueRef.current);
      setEditing(false);
      setDraft(startingValueRef.current);
    } else if (event.key === "Enter" && !multiline) {
      event.preventDefault();
      if (onEnter) onEnter();
      else focusInvoiceField(event.currentTarget, 1);
    } else if (event.key === "ArrowDown" || event.key === "ArrowUp"
      || event.key === "ArrowLeft" || event.key === "ArrowRight") {
      handleInvoiceFieldKeyDown(event);
    }
  };

  const sharedProps = {
    ref: inputRef,
    className: `direct-editable-input ${className}${error ? " has-error" : ""}`,
    "aria-label": "Edit invoice value",
    "aria-invalid": Boolean(error),
    placeholder: "Enter value",
    value: draft,
    onChange: handleChange,
    onBlur: commit,
    onKeyDown: handleKeyDown,
    inputMode: numeric ? "decimal" : undefined,
  };

  return editing ? (
    <>
      {multiline ? <textarea {...sharedProps} className={`${sharedProps.className} screen-only`} rows={2} /> : <input {...sharedProps} className={`${sharedProps.className} screen-only`} type="text" />}
      <span className={`direct-editable print-only ${className}${error ? " has-error" : ""}`} data-empty={!draft ? "true" : "false"}>{draft}</span>
    </>
  ) : (
    <span
      className={`direct-editable ${className}${error ? " has-error" : ""}`}
      role="textbox"
      aria-label="Edit invoice value"
      aria-invalid={Boolean(error)}
      data-empty={!draft && !value ? "true" : "false"}
      tabIndex={0}
      onClick={startEditing}
      onFocus={startEditing}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          startEditing();
        }
      }}
    >
      {value || ""}
    </span>
  );
}

const PreviewPage = ({ COMPANY, form, dateForPrint, calculatedCharges, money, totals, amountInWords, taxSummary, currencies, currencySettings, gstRates, items, customers, buyers, errors, updateField, updateCharge, updateChargeCurrency, applyCatalogItem, addCharge, removeCharge, canAddCharge, canRemoveCharge, onSelectShipper, onSelectBuyer }) => {
  const missingExchangeRates = calculatedCharges.filter((row) =>
    row.currency !== "INR" && (!Number.isFinite(Number(row.exchangeRate)) || Number(row.exchangeRate) <= 0)
  ).length;
  const shipperName = String(form.shipper || "").trim().toLowerCase();
  const selectedShipper = shipperName && customers.find((customer) =>
    customer.name?.trim().toLowerCase() === shipperName
  );
  const shipperEmail = selectedShipper?.email?.trim() || "";
  const invoiceShipperAddress = addInvoiceAddressEmail(form.shipperAddress, shipperEmail);
  const updateShipperAddress = (value) => {
    updateField("shipperAddress")(removeInvoiceAddressEmail(value, shipperEmail));
  };
  const buyerName = String(form.customerName || "").trim().toLowerCase();
  const selectedBuyer = buyerName && buyers.find((buyer) =>
    buyer.name?.trim().toLowerCase() === buyerName
  );
  const buyerEmail = selectedBuyer?.email?.trim() || "";
  const invoiceBuyerAddress = addInvoiceAddressEmail(form.customerAddress, buyerEmail);
  const updateBuyerAddress = (value) => {
    updateField("customerAddress")(removeInvoiceAddressEmail(value, buyerEmail));
  };
  const formatExchangeRate = (value) => {
    const exchangeRate = Number(value);
    return Number.isFinite(exchangeRate) && exchangeRate > 0
      ? exchangeRate.toFixed(2).replace(/0$/, "")
      : "Not set";
  };
  let chargeSerialNumber = 0;
  const chargeRows = calculatedCharges.map((row, rowIndex) => {
    const isEmpty = !row.description.trim() && !row.sac.trim()
      && (!String(row.rateText).trim() || Number(row.rateText) === 0);
    return {
      row,
      isEmpty,
      rowIndex,
      serialNumber: isEmpty ? "" : ++chargeSerialNumber,
    };
  });
  return (
    <section className="preview-column">
      <div className="preview-heading">
        <div className="preview-heading-actions">
          <label className="preview-tax-control screen-only">
            <span>Tax treatment</span>
            <select value={form.taxMode} onChange={(event) => updateField("taxMode")(event.target.value)}>
              <option value="intra">Within state · CGST + SGST</option>
              <option value="inter">Interstate · IGST</option>
            </select>
          </label>
        </div>
      </div>
      <article className={`invoice-page compact-invoice${chargeSerialNumber > 10 ? " invoice-multipage" : ""}`}>
        <div className="invoice-company-watermark" aria-hidden="true">{COMPANY.name}</div>
        <header className="invoice-header">
          <div className="invoice-company-logo">
            <img src={ietGearLogo} alt="IET Logo" />
          </div>
          <div className="invoice-company-details">
            <h1>IET LOGISTICS PRIVATE LIMITED</h1>
            <p>Office : 101, Amar Bldg, Factory Lane, Borivali (W), Mumbai – 400092, India</p>
            <div className="invoice-contact-details">
              <span>Email id : info@ietlogistics.in</span>
              <span>Web : www.ietlogistics.in</span>
            </div>
          </div>
          <div className="invoice-tax-details">
            <div>PAN: AAHCI3210J</div>
            <div>GSTIN: 27AAHCI3210J1ZQ</div>
            <div>UDYAM NO.:MH-18-0309363</div>
          </div>
        </header>
        <h2 className="invoice-title">TAX INVOICE</h2>

        <section className="invoice-details-box">
          <div className="invoice-party-details">
            <div className="invoice-detail-row invoice-party-name-row"><strong>Shipper</strong><span><PartyPicker value={form.shipper} parties={customers} partyName="Shipper" addressClass="shipper-address-edit" onChange={updateField("shipper")} onSelectParty={onSelectShipper} /></span></div>
            <EditableText className="customer-address-edit shipper-address-edit" value={invoiceShipperAddress} onChange={updateShipperAddress} multiline />
            <div className="invoice-detail-row invoice-gstin-row"><strong>GSTIN</strong><span><EditableText value={form.customerGstin} onChange={updateField("customerGstin")} error={errors.customerGstin} /></span></div>
            <div className="invoice-gstin-gap" aria-hidden="true" />
            {[
              ["Vessel / Voy", "vesselVoyage", form.vesselVoyage || [form.vessel, form.voyage].filter(Boolean).join(" ")],
              ["Port Of Loading", "portLoading", form.portLoading],
              ["Port Of Discharge", "portDischarge", form.portDischarge],
              ["Container No.", "containerNo", form.containerNo],
            ].map(([label, field, value]) => <div className={`invoice-detail-row${label === "Vessel / Voy" ? " invoice-vessel-row" : ""}`} key={label}><strong>{label}</strong><span><EditableText value={value} onChange={updateField(field)} error={errors[field]} /></span></div>)}
            <div className="invoice-detail-row"><strong>Date Of Sailing</strong><span><EditableText value={dateForPrint(form.sailing)} onChange={(value) => updateField("sailing")(normalizeDateInput(value))} /></span></div>
            <div className="invoice-detail-row"><strong>BL No</strong><span><EditableText value={form.blNo} onChange={updateField("blNo")} /></span></div>
            <div className="invoice-detail-row"><strong>BL Date</strong><span><EditableText value={dateForPrint(form.blDate)} onChange={(value) => updateField("blDate")(normalizeDateInput(value))} /></span></div>
          </div>
          <div className="invoice-extra-details">
            <div className="invoice-right-row invoice-buyer-row"><strong>Buyer</strong><span><PartyPicker value={form.customerName} parties={buyers} partyName="Buyer" addressClass="buyer-address-edit" onChange={updateField("customerName")} onSelectParty={onSelectBuyer} error={errors.customerName} /></span></div>
            <EditableText className="invoice-right-address buyer-address-edit" value={invoiceBuyerAddress} onChange={updateBuyerAddress} multiline error={errors.customerAddress} />
            <div className="invoice-gstin-gap" aria-hidden="true" />
            <div className="invoice-invisible-row" aria-hidden="true" />
            <div className="invoice-right-row invoice-aligned-row"><strong>Invoice No</strong><span><EditableText value={form.proformaNo} onChange={updateField("proformaNo")} error={errors.proformaNo} /></span></div>
            <div className="invoice-right-row invoice-aligned-row"><strong>Invoice Date</strong><span><EditableText value={dateForPrint(form.date)} onChange={(value) => updateField("date")(normalizeDateInput(value))} error={errors.date} /></span></div>
            <div className="invoice-right-row"><strong>Volume</strong><span className="volume-container-value"><EditableText className="volume-value" value={form.volume} onChange={updateField("volume")} numeric error={errors.volume} /><span className="invoice-inline-x">X</span><EditableText className="container-type-value" value={formatContainerType(form.containerType)} onChange={updateField("containerType")} /></span></div>
            <label className="invoice-right-row invoice-document-selector screen-only"><strong>Document</strong><select className="shipping-document-select" value={form.shippingDocumentType || "shippingBill"} onChange={(event) => {
              const details = event.currentTarget.closest(".invoice-extra-details");
              updateField("shippingDocumentType")(event.target.value);
              window.requestAnimationFrame(() => {
                details?.querySelector(".invoice-document-field .direct-editable")?.focus();
              });
            }}><option value="shippingBill">Shipping Bill</option><option value="boe">BOE</option></select></label>
            {form.shippingDocumentType === "boe" ? <>
              <div className="invoice-right-row invoice-document-field"><strong>BOE No</strong><span><EditableText value={form.boeNo || form.bookingNo} onChange={updateField("boeNo")} /></span></div>
              <div className="invoice-right-row invoice-document-field"><strong>BOE Date</strong><span><EditableText value={dateForPrint(form.boeDate || form.ltDate)} onChange={(value) => updateField("boeDate")(normalizeDateInput(value))} /></span></div>
            </> : <>
              <div className="invoice-right-row invoice-document-field"><strong>Shipping Bill No</strong><span><EditableText value={form.shippingBillNo || form.blNo} onChange={updateField("shippingBillNo")} /></span></div>
              <div className="invoice-right-row invoice-document-field invoice-shipping-bill-date"><strong>Shipping Bill Date</strong><span><EditableText value={dateForPrint(form.shippingBillDate || form.ltDate)} onChange={(value) => updateField("shippingBillDate")(normalizeDateInput(value))} /></span></div>
            </>}
            <div className="invoice-right-row"><strong>Cargo Weight</strong><span><EditableText value={form.cargoWeight} onChange={updateField("cargoWeight")} /></span></div>
            <div className="invoice-right-row"><strong>CBM</strong><span><EditableText value={form.cbm} onChange={updateField("cbm")} /></span></div>
          </div>
        </section>

        <table className={`invoice-charges ${form.taxMode === "inter" ? "interstate-table" : ""}`}>
          <thead>
            <tr>
              <th rowSpan="2" className="col-sr">SrNo.</th><th rowSpan="2" className="col-desc">Description</th><th rowSpan="2" className="col-sac">SAC</th>
              <th rowSpan="2" className="col-qty">Qty</th><th rowSpan="2" className="col-curr">Curr</th><th rowSpan="2" className="col-roe">ROE</th><th rowSpan="2" className="col-rate">Rate</th><th rowSpan="2" className="col-amount taxable-amount">Amount (INR)</th>
              {form.taxMode === "intra" ? <><th colSpan="2">CGST</th><th colSpan="2">SGST</th></> : <th colSpan="2">IGST</th>}
              <th rowSpan="2" className="col-total">Total (INR)</th>
            </tr>
            <tr>{form.taxMode === "intra" ? <><th>Rate</th><th>Amt (INR)</th><th>Rate</th><th>Amt (INR)</th></> : <><th>Rate</th><th>Amt (INR)</th></>}</tr>
          </thead>
          <tbody>
              {chargeRows.map(({ row, isEmpty, serialNumber, rowIndex }) => (
                <tr key={row.id} className={[
                  isEmpty && "invoice-empty-charge-row",
                  row.currency !== "INR" && "invoice-currency-row",
                ].filter(Boolean).join(" ") || undefined}>
                  <td>{serialNumber}</td><td className="charge-description-cell"><DescriptionPicker chargeId={row.id} value={row.description} items={items} error={errors[`charge-${row.id}-description`]} onChange={(value) => updateCharge(row.id, "description", value)} onSelectItem={(item) => applyCatalogItem(row.id, item)} /><button type="button" className="charge-row-remove screen-only" aria-label={`Remove item ${serialNumber || rowIndex + 1}`} title="Remove this item row" disabled={!canRemoveCharge} onClick={() => removeCharge(row.id)}>×</button></td><td className="center sac-cell"><EditableText value={row.sac} onChange={(value) => updateCharge(row.id, "sac", value)} error={errors[`charge-${row.id}-sac`]} /></td>
                  <td className="num"><EditableText value={formatQuantity(row.qty)} onChange={(value) => updateCharge(row.id, "qty", value)} numeric error={errors[`charge-${row.id}-qty`]} /></td>
                  <td className="center currency-cell">
                    <select className="invoice-currency-select screen-only" aria-label={`Currency for charge ${rowIndex + 1}`} aria-invalid={Boolean(errors[`charge-${row.id}-currency`])} value={row.currency} onChange={(event) => updateChargeCurrency(row.id, event.target.value)} onKeyDown={(event) => {
                      if (event.key === "ArrowLeft") {
                        event.preventDefault();
                        focusInvoiceField(event.currentTarget, -1);
                      } else {
                        handleInvoiceFieldKeyDown(event);
                      }
                    }}>
                      {currencies.map((currency) => <option key={currency} value={currency}>{currency}</option>)}
                    </select>
                    <span className="invoice-currency-print">{row.currency}</span>
                  </td>
                  <td className="num roe-cell">{formatExchangeRate(row.exchangeRate)}</td>
                  <td className="num"><EditableText value={formatRate(row.rateText)} onChange={(value) => updateCharge(row.id, "rate", value.replace(/,/g, ""))} error={errors[`charge-${row.id}-rate`]} onEnter={rowIndex === chargeRows.length - 1 && canAddCharge ? addCharge : undefined} /></td><td className="num taxable-amount">{money(row.amount)}</td>
                  {form.taxMode === "intra" ? <><td className="center">{row.gstRate / 2}%</td><td className="num">{money(row.cgst)}</td><td className="center">{row.gstRate / 2}%</td><td className="num">{money(row.sgst)}</td></> : <><td className="center">{row.gstRate}%</td><td className="num">{money(row.igst)}</td></>}
                  <td className="num">{money(row.total)}</td>
                </tr>
              ))}
          </tbody>
        </table>
        <div className="invoice-add-charge-control screen-only">
          <button type="button" className="invoice-add-charge-button" aria-label="Add invoice row" title={canAddCharge ? "Add invoice row" : "Maximum of 200 items per invoice"} disabled={!canAddCharge} onClick={addCharge}>+</button>
        </div>

        <div className="invoice-bottom-section">
          <div className={`invoice-table-continuation${form.taxMode === "inter" ? " interstate" : ""}`} aria-hidden="true">
            {Array.from({ length: form.taxMode === "inter" ? 11 : 13 }, (_, index) => <span key={index} />)}
          </div>
          <div className="invoice-print-footer">
            <div className={`invoice-taxable-summary${form.taxMode === "inter" ? " interstate" : ""}`}>
              <div className={`invoice-taxable-summary-lines${form.taxMode === "inter" ? " interstate" : ""}`} aria-hidden="true">
                {Array.from({ length: form.taxMode === "inter" ? 11 : 13 }, (_, index) => <span key={index} />)}
              </div>
              <span className="invoice-taxable-label">Taxable Amount :&nbsp; {money(totals.taxable)}</span>
              <span className="num taxable-amount">{money(totals.taxable)}</span>
              {form.taxMode === "intra" ? <>
                <span />
                <span className="num">{money(totals.cgst)}</span>
                <span />
                <span className="num">{money(totals.sgst)}</span>
              </> : <>
                <span />
                <span className="num">{money(totals.igst)}</span>
              </>}
              <span className="num">{money(totals.total)}</span>
            </div>
            <div className="invoice-currency-note">
              {missingExchangeRates > 0 && <strong className="currency-fx-warning screen-only">Enter the INR exchange rate in Currencies settings for {missingExchangeRates} foreign-currency charge(s) before printing.</strong>}
            </div>
            <div className="invoice-total-strip"><span>{amountInWords(totals.total)}</span><strong>Total Amount&nbsp;&nbsp; ₹ &nbsp;{money(totals.total)}</strong></div>

            <table className="invoice-tax-summary">
              <thead>
                <tr><th rowSpan="2">SAC</th><th rowSpan="2" className="taxable-amount">Taxable (INR)</th><th rowSpan="2">GST Rate</th>{form.taxMode === "intra" ? <><th colSpan="2">SGST (INR)</th><th colSpan="2">CGST (INR)</th></> : <th>IGST Amount (INR)</th>}<th rowSpan="2">Total Tax (INR)</th></tr>
                <tr>{form.taxMode === "intra" ? <><th>Rate</th><th>Amount</th><th>Rate</th><th>Amount</th></> : <th>Rate</th>}</tr>
              </thead>
              <tbody>
                {taxSummary.map((row) => <tr key={`${row.sac}-${row.gstRate}`}>
                  <td>{row.sac || "—"}</td><td className="num taxable-amount">{money(row.taxable)}</td><td>{row.gstRate}%</td>
                  {form.taxMode === "intra" ? <><td>{row.gstRate / 2}%</td><td className="num">{money(row.sgst)}</td><td>{row.gstRate / 2}%</td><td className="num">{money(row.cgst)}</td></> : <><td className="num">{money(row.igst)}</td></>}
                  <td className="num">{money(row.tax)}</td>
                </tr>)}
                <tr className="summary-total-row"><td><strong>Total</strong></td><td className="num taxable-amount">{money(totals.taxable)}</td><td />{form.taxMode === "intra" ? <><td /><td className="num">{money(totals.sgst)}</td><td /><td className="num">{money(totals.cgst)}</td></> : <><td className="num">{money(totals.igst)}</td></>}<td className="num">{money(totals.cgst + totals.sgst + totals.igst)}</td></tr>
              </tbody>
            </table>

            <section className="invoice-terms"><h3>Term &amp; Conditions</h3>
            <p>If we do not receive confirmation on INVOICE in next 2 days we will consider this as</p>
            <p>FINAL invoice and TAX / E-Invoice shall be raised. Once E-Invoice is generated it cannot be changed.</p>
            </section>
            <div className="invoice-bank-sign">
              <div><strong className="bank-title-print">Bank Account Details :</strong>
                <div className="bank-print-row"><strong>Name</strong><span>: &nbsp;{COMPANY.bank.beneficiary}</span></div>
                <div className="bank-print-row"><strong>Bank</strong><span>: &nbsp;{COMPANY.bank.name}</span></div>
                <div className="bank-print-row bank-address-row"><strong>Address</strong><span>: &nbsp;{COMPANY.bank.address}</span></div>
                <div className="bank-print-row"><strong>Account No</strong><span>: &nbsp;{COMPANY.bank.account}</span></div>
                <div className="bank-print-row"><strong>IFSC Code</strong><span>: &nbsp;{COMPANY.bank.ifsc}</span></div>
                <div className="bank-print-row"><strong>Branch</strong><span>: &nbsp;{COMPANY.bank.branch}</span></div>
              </div>
              <div className="invoice-signature">
                <div className="invoice-signature-content">
                  <strong>For {COMPANY.name}</strong>
                  <div className="signature-gap" />
                  <strong>Auth. Signatory</strong>
                </div>
              </div>
            </div>
          </div>
        </div>
      </article>
    </section>
  )
}

export default PreviewPage;
