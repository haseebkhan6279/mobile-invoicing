import type { PrintCurrency } from "@/lib/money";

// Echo Logic prints Atlantic's company/VAT/EORI numbers. Supreme Retail
// overrides them with its own (and has no EORI yet).
const REGISTRATION = {
  companyNo: "NI742244",
  vatNumber: "GB048681389",
  eoriNumber: "GB048681389000",
} as const;

/**
 * Issued GBP invoices until 2026-11-13 (internal id "ECHO"); paid into Zempler.
 * Kept so invoices issued under Echo Logic keep printing as Echo Logic.
 */
export const echoLogic = {
  legalName: "Echo Logic Tech LTD",
  tradingName: "Echo Logic Tech LTD",
  shortName: "Echo Logic",
  logo: "/echo.jpeg" as string | null,
  ...REGISTRATION,
  address: {
    line1: "51-B Deptford High Street",
    line2: "",
    postcode: "SE8 4AD",
    city: "London",
    country: "United Kingdom",
  },
  phoneDisplay: "07561400005",
  whatsappDisplay: "07561400005",
  email: "echologicltd@gmail.com",
  tagline: "Wholesale operations",
  bank: {
    bankName: "Zempler",
    accountName: "Echo Logic Tech LTD",
    sortCode: "08-71-99",
    accountNumber: "14800963",
  },
} as const;

/** Issues GBP invoices from 2026-11-13 (internal id "SUPREME"); paid into its own Tide account. */
export const supremeRetail = {
  legalName: "Supreme Retail Solutions LTD",
  tradingName: "Supreme Retail Solutions LTD",
  shortName: "Supreme Retail",
  logo: null as string | null,
  ...REGISTRATION,
  // Supreme Retail's own registration; it has no EORI number yet.
  companyNo: "16445997",
  vatNumber: "GB529745552",
  eoriNumber: null as string | null,
  address: {
    line1: "9 Coverdale Way",
    line2: "",
    postcode: "SL2 2LZ",
    city: "Slough",
    country: "United Kingdom",
  },
  phoneDisplay: "07561400005",
  whatsappDisplay: "07561400005",
  email: "supremeretailsolutions9@gmail.com",
  tagline: "Wholesale operations",
  bank: {
    bankName: "Tide",
    accountName: "Supreme Retail Solutions LTD",
    sortCode: "04-06-05",
    accountNumber: "33219703",
    bankAddress: ["4th Floor, The Featherstone Building", "66 City Road", "London EC1Y 2AL"],
  },
} as const;

/** Issues EUR invoices; paid into its own Wise account. */
export const atlantic = {
  legalName: "Atlantic Devices Solutions LTD",
  tradingName: "Atlantic Devices Solutions LTD",
  shortName: "Atlantic",
  logo: "/ads.jpeg" as string | null,
  ...REGISTRATION,
  address: {
    line1: "12-16 Bridge Street",
    line2: "",
    postcode: "BT1 1LU",
    city: "Belfast",
    country: "United Kingdom",
  },
  phoneDisplay: "+447561400005",
  whatsappDisplay: "+447561400005",
  email: "atlanticdevicessolutions@gmail.com",
  tagline: "Wholesale operations",
  bank: {
    bankName: "Wise",
    accountName: "Atlantic Devices Solutions LTD",
    iban: "BE85 9059 6137 6606",
    swift: "TRWIBEB1XXX",
    bankAddress: ["Rue du Trone 100, 3rd Floor", "Brussels, 1050", "Belgium"],
  },
} as const;

/** Atlantic's GBP account, for Atlantic invoices paid in pounds. */
const atlanticTide = {
  bankName: "Tide",
  accountName: "Atlantic Devices Solutions LTD",
  sortCode: "04-06-05",
  accountNumber: "32778387",
} as const;

export type CompanyEntity = typeof echoLogic | typeof supremeRetail | typeof atlantic;
export type IssuingEntityId = "ATLANTIC" | "SUPREME" | "ECHO";
/**
 * SUPREME = Supreme Retail Tide, GBP = Echo Logic Zempler (legacy),
 * EUR = Atlantic Wise, TIDE = Atlantic Tide (GBP).
 */
export type BankAccountId = "SUPREME" | "GBP" | "EUR" | "TIDE";

/** App chrome — sidebar and login — is branded with the parent entity. */
export const company = atlantic;

export function resolveIssuingEntity(
  entity?: string | null,
  printCurrency?: string,
): IssuingEntityId {
  if (entity === "ATLANTIC" || entity === "SUPREME" || entity === "ECHO") return entity;
  // Stored invoices always carry an entity; this default only applies to new ones.
  return printCurrency === "EUR" ? "ATLANTIC" : "SUPREME";
}

export function resolveBankAccount(
  account?: string | null,
  printCurrency?: string,
): BankAccountId {
  if (account === "SUPREME" || account === "GBP" || account === "EUR" || account === "TIDE") {
    return account;
  }
  return printCurrency === "EUR" ? "EUR" : "SUPREME";
}

/** Bank a form preselects: EUR goes to Wise, GBP to the issuer's own pound account. */
export function defaultBankAccount(
  entity: IssuingEntityId,
  printCurrency?: string,
): BankAccountId {
  if (printCurrency === "EUR") return "EUR";
  if (entity === "ATLANTIC") return "TIDE";
  return entity === "ECHO" ? "GBP" : "SUPREME";
}

export function companyForEntity(entity: IssuingEntityId): CompanyEntity {
  if (entity === "ATLANTIC") return atlantic;
  return entity === "ECHO" ? echoLogic : supremeRetail;
}

/** EUR documents default to Atlantic, GBP to Supreme Retail. */
export function companyForCurrency(currency: PrintCurrency = "GBP"): CompanyEntity {
  return companyForEntity(resolveIssuingEntity(null, currency));
}

export function bankDetailLinesForAccount(account: BankAccountId) {
  if (account === "TIDE") return bankLines(atlanticTide);
  if (account === "EUR") return bankDetailLines(atlantic);
  return bankDetailLines(account === "GBP" ? echoLogic : supremeRetail);
}

export function addressLines(entity: CompanyEntity) {
  const { line1, line2, postcode, city, country } = entity.address;
  return [line1, line2, `${postcode} ${city}`, country].filter(Boolean) as string[];
}

/** Bank block for the entity issuing the document. */
export function bankDetailLines(entity: CompanyEntity) {
  return bankLines(entity.bank);
}

function bankLines(bank: CompanyEntity["bank"] | typeof atlanticTide) {
  if ("iban" in bank) {
    return [
      `Bank Name: ${bank.bankName}`,
      `Account Name: ${bank.accountName}`,
      `IBAN: ${bank.iban}`,
      `Swift/BIC: ${bank.swift}`,
      `Bank Address: ${bank.bankAddress.join(", ")}`,
    ];
  }
  return [
    `Bank Name: ${bank.bankName}`,
    `Account Name: ${bank.accountName}`,
    `Sort code: ${bank.sortCode}`,
    `Account: ${bank.accountNumber}`,
    ...("bankAddress" in bank ? [`Bank Address: ${bank.bankAddress.join(", ")}`] : []),
  ];
}
