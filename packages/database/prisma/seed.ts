import {
  PrismaClient,
  FacilityType,
  FacilityTier,
  MunicipalityType,
  WarehouseType,
  ProductCategory,
  BbbeeLevel,
  ProgrammeSector,
  ProgrammeStatus,
  UserRole,
} from '@prisma/client'

const prisma = new PrismaClient()

// ─── PROVINCES ───────────────────────────────────────────────────────────────

const PROVINCES = [
  { name: 'Gauteng',        code: 'GP'  },
  { name: 'KwaZulu-Natal',  code: 'KZN' },
  { name: 'Western Cape',   code: 'WC'  },
  { name: 'Eastern Cape',   code: 'EC'  },
  { name: 'Limpopo',        code: 'LP'  },
  { name: 'Mpumalanga',     code: 'MP'  },
  { name: 'Free State',     code: 'FS'  },
  { name: 'North West',     code: 'NW'  },
  { name: 'Northern Cape',  code: 'NC'  },
]

// ─── DISTRICTS ───────────────────────────────────────────────────────────────

const DISTRICTS = [
  // Gauteng (5)
  { name: 'City of Tshwane Metropolitan',          code: 'GT002', provinceCode: 'GP'  },
  { name: 'City of Johannesburg Metropolitan',     code: 'GT011', provinceCode: 'GP'  },
  { name: 'Ekurhuleni Metropolitan',               code: 'GT013', provinceCode: 'GP'  },
  { name: 'West Rand District',                    code: 'DC48',  provinceCode: 'GP'  },
  { name: 'Sedibeng District',                     code: 'DC42',  provinceCode: 'GP'  },
  // KwaZulu-Natal (11)
  { name: 'eThekwini Metropolitan',                code: 'ETH',   provinceCode: 'KZN' },
  { name: 'Amajuba District',                      code: 'DC25',  provinceCode: 'KZN' },
  { name: 'Harry Gwala District',                  code: 'DC43',  provinceCode: 'KZN' },
  { name: 'iLembe District',                       code: 'DC29',  provinceCode: 'KZN' },
  { name: 'King Cetshwayo District',               code: 'DC28',  provinceCode: 'KZN' },
  { name: 'Ugu District',                          code: 'DC21',  provinceCode: 'KZN' },
  { name: 'uMgungundlovu District',                code: 'DC22',  provinceCode: 'KZN' },
  { name: 'uMkhanyakude District',                 code: 'DC27',  provinceCode: 'KZN' },
  { name: 'uMzinyathi District',                   code: 'DC23',  provinceCode: 'KZN' },
  { name: 'uThukela District',                     code: 'DC24',  provinceCode: 'KZN' },
  { name: 'Zululand District',                     code: 'DC26',  provinceCode: 'KZN' },
  // Western Cape (6)
  { name: 'City of Cape Town Metropolitan',        code: 'CPT',   provinceCode: 'WC'  },
  { name: 'Cape Winelands District',               code: 'DC2',   provinceCode: 'WC'  },
  { name: 'Central Karoo District',                code: 'DC5',   provinceCode: 'WC'  },
  { name: 'Garden Route District',                 code: 'DC4',   provinceCode: 'WC'  },
  { name: 'Overberg District',                     code: 'DC3',   provinceCode: 'WC'  },
  { name: 'West Coast District',                   code: 'DC1',   provinceCode: 'WC'  },
  // Eastern Cape (8)
  { name: 'Buffalo City Metropolitan',             code: 'BUF',   provinceCode: 'EC'  },
  { name: 'Nelson Mandela Bay Metropolitan',       code: 'NMA',   provinceCode: 'EC'  },
  { name: 'Amathole District',                     code: 'DC12',  provinceCode: 'EC'  },
  { name: 'Chris Hani District',                   code: 'DC13',  provinceCode: 'EC'  },
  { name: 'Joe Gqabi District',                    code: 'DC14',  provinceCode: 'EC'  },
  { name: 'O.R. Tambo District',                   code: 'DC15',  provinceCode: 'EC'  },
  { name: 'Alfred Nzo District',                   code: 'DC44',  provinceCode: 'EC'  },
  { name: 'Sarah Baartman District',               code: 'DC10',  provinceCode: 'EC'  },
  // Limpopo (5)
  { name: 'Capricorn District',                    code: 'DC35',  provinceCode: 'LP'  },
  { name: 'Mopani District',                       code: 'DC33',  provinceCode: 'LP'  },
  { name: 'Sekhukhune District',                   code: 'DC47',  provinceCode: 'LP'  },
  { name: 'Vhembe District',                       code: 'DC34',  provinceCode: 'LP'  },
  { name: 'Waterberg District',                    code: 'DC36',  provinceCode: 'LP'  },
  // Mpumalanga (3)
  { name: 'Ehlanzeni District',                    code: 'DC32',  provinceCode: 'MP'  },
  { name: 'Gert Sibande District',                 code: 'DC30',  provinceCode: 'MP'  },
  { name: 'Nkangala District',                     code: 'DC31',  provinceCode: 'MP'  },
  // Free State (5)
  { name: 'Mangaung Metropolitan',                 code: 'MAN',   provinceCode: 'FS'  },
  { name: 'Fezile Dabi District',                  code: 'DC20',  provinceCode: 'FS'  },
  { name: 'Lejweleputswa District',                code: 'DC18',  provinceCode: 'FS'  },
  { name: 'Thabo Mofutsanyana District',           code: 'DC19',  provinceCode: 'FS'  },
  { name: 'Xhariep District',                      code: 'DC16',  provinceCode: 'FS'  },
  // North West (4)
  { name: 'Bojanala Platinum District',            code: 'DC37',  provinceCode: 'NW'  },
  { name: 'Dr Kenneth Kaunda District',            code: 'DC40',  provinceCode: 'NW'  },
  { name: 'Dr Ruth Segomotsi Mompati District',    code: 'DC39',  provinceCode: 'NW'  },
  { name: 'Ngaka Modiri Molema District',          code: 'DC38',  provinceCode: 'NW'  },
  // Northern Cape (5)
  { name: 'Frances Baard District',               code: 'DC9',   provinceCode: 'NC'  },
  { name: 'John Taolo Gaetsewe District',          code: 'DC45',  provinceCode: 'NC'  },
  { name: 'Namakwa District',                      code: 'DC6',   provinceCode: 'NC'  },
  { name: 'Pixley ka Seme District',               code: 'DC7',   provinceCode: 'NC'  },
  { name: 'ZF Mgcawu District',                    code: 'DC8',   provinceCode: 'NC'  },
]

// ─── MUNICIPALITIES ───────────────────────────────────────────────────────────

const MUNICIPALITIES = [
  { name: 'City of Tshwane',   code: 'TSH',   type: MunicipalityType.METROPOLITAN, districtCode: 'GT002' },
  { name: 'City of Johannesburg', code: 'JHB', type: MunicipalityType.METROPOLITAN, districtCode: 'GT011' },
  { name: 'Ekurhuleni',        code: 'EKU',   type: MunicipalityType.METROPOLITAN, districtCode: 'GT013' },
  { name: 'eThekwini',         code: 'ETH_M', type: MunicipalityType.METROPOLITAN, districtCode: 'ETH'   },
  { name: 'City of Cape Town', code: 'CPT_M', type: MunicipalityType.METROPOLITAN, districtCode: 'CPT'   },
  { name: 'Buffalo City',      code: 'BUF_M', type: MunicipalityType.METROPOLITAN, districtCode: 'BUF'   },
  { name: 'Nelson Mandela Bay', code: 'NMA_M', type: MunicipalityType.METROPOLITAN, districtCode: 'NMA'  },
  { name: 'Mangaung',          code: 'MAN_M', type: MunicipalityType.METROPOLITAN, districtCode: 'MAN'   },
  { name: 'Rand West City',    code: 'GT481', type: MunicipalityType.LOCAL,         districtCode: 'DC48'  },
  { name: 'Merafong City',     code: 'GT484', type: MunicipalityType.LOCAL,         districtCode: 'DC48'  },
  { name: 'Mogale City',       code: 'GT482', type: MunicipalityType.LOCAL,         districtCode: 'DC48'  },
  { name: 'Emfuleni',          code: 'DC421', type: MunicipalityType.LOCAL,         districtCode: 'DC42'  },
  { name: 'Lesedi',            code: 'DC422', type: MunicipalityType.LOCAL,         districtCode: 'DC42'  },
  { name: 'Midvaal',           code: 'DC423', type: MunicipalityType.LOCAL,         districtCode: 'DC42'  },
]

// ─── WAREHOUSES ───────────────────────────────────────────────────────────────

const WAREHOUSES = [
  {
    name: 'Batho Pele Hub — Midrand (Gauteng)',
    code: 'HUB-GP-01', provinceCode: 'GP',
    address: 'Midrand, Gauteng, South Africa',
    latitude: -25.9908, longitude: 28.1282,
    type: WarehouseType.REGIONAL_HUB,
    active: true, totalCapacityCbm: 2000,
  },
  {
    name: 'Batho Pele Hub — Pinetown (KZN)',
    code: 'HUB-KZN-01', provinceCode: 'KZN',
    address: 'Pinetown, KwaZulu-Natal, South Africa',
    latitude: -29.8179, longitude: 30.8606,
    type: WarehouseType.REGIONAL_HUB,
    active: false,
  },
  {
    name: 'Batho Pele Hub — Bellville (Western Cape)',
    code: 'HUB-WC-01', provinceCode: 'WC',
    address: 'Bellville, Western Cape, South Africa',
    latitude: -33.8965, longitude: 18.6299,
    type: WarehouseType.REGIONAL_HUB,
    active: false,
  },
  {
    name: 'Batho Pele Hub — East London (Eastern Cape)',
    code: 'HUB-EC-01', provinceCode: 'EC',
    address: 'East London, Eastern Cape, South Africa',
    latitude: -32.9951, longitude: 27.8649,
    type: WarehouseType.REGIONAL_HUB,
    active: false,
  },
  {
    name: 'Batho Pele Hub — Polokwane (Limpopo)',
    code: 'HUB-LP-01', provinceCode: 'LP',
    address: 'Polokwane, Limpopo, South Africa',
    latitude: -23.9045, longitude: 29.4687,
    type: WarehouseType.REGIONAL_HUB,
    active: false,
  },
  {
    name: 'Batho Pele Hub — Bloemfontein (Free State)',
    code: 'HUB-FS-01', provinceCode: 'FS',
    address: 'Bloemfontein, Free State, South Africa',
    latitude: -29.1210, longitude: 26.2140,
    type: WarehouseType.REGIONAL_HUB,
    active: false,
  },
]

// ─── RT75-2025 PRODUCTS ───────────────────────────────────────────────────────
// Actual item codes and descriptions from the contract pricing schedule.
// tenderRef='RT75-2025' scopes these to the condom/lubricant programme.
// When adding ARVs, malaria, or other programmes: use their own tenderRef.

const PRODUCTS = [
  // ── Male Condoms (Pack of 200) ──
  {
    name: 'Condoms, Male — Vanilla (Natural), Pack of 200',
    sku: 'RT75-02-001', category: ProductCategory.MALE_CONDOM,
    tenderRef: 'RT75-2025', manufacturer: null, countryOfOrigin: null,
    shelfLifeDays: 1825, unitOfMeasure: 'PACK', unitsPerCarton: 200,
    innName: 'Condom, male', emlListed: false,
  },
  {
    name: 'Condoms, Male — Banana (Yellow), Pack of 200',
    sku: 'RT75-02-002', category: ProductCategory.MALE_CONDOM,
    tenderRef: 'RT75-2025', manufacturer: null, countryOfOrigin: null,
    shelfLifeDays: 1825, unitOfMeasure: 'PACK', unitsPerCarton: 200,
    innName: 'Condom, male', emlListed: false,
  },
  {
    name: 'Condoms, Male — Grape (Purple), Pack of 200',
    sku: 'RT75-02-003', category: ProductCategory.MALE_CONDOM,
    tenderRef: 'RT75-2025', manufacturer: null, countryOfOrigin: null,
    shelfLifeDays: 1825, unitOfMeasure: 'PACK', unitsPerCarton: 200,
    innName: 'Condom, male', emlListed: false,
  },
  {
    name: 'Condoms, Male — Strawberry (Red), Pack of 200',
    sku: 'RT75-02-004', category: ProductCategory.MALE_CONDOM,
    tenderRef: 'RT75-2025', manufacturer: null, countryOfOrigin: null,
    shelfLifeDays: 1825, unitOfMeasure: 'PACK', unitsPerCarton: 200,
    innName: 'Condom, male', emlListed: false,
  },
  // ── Male Youth Condoms (Pack of 144) ──
  {
    name: 'Condoms, Male Youth — Vanilla (Cream), Pack of 144',
    sku: 'RT75-03-001', category: ProductCategory.MALE_CONDOM,
    tenderRef: 'RT75-2025', manufacturer: null, countryOfOrigin: null,
    shelfLifeDays: 1825, unitOfMeasure: 'PACK', unitsPerCarton: 144,
    innName: 'Condom, male', emlListed: false,
  },
  {
    name: 'Condoms, Male Youth — Grape (Purple), Pack of 144',
    sku: 'RT75-03-002', category: ProductCategory.MALE_CONDOM,
    tenderRef: 'RT75-2025', manufacturer: null, countryOfOrigin: null,
    shelfLifeDays: 1825, unitOfMeasure: 'PACK', unitsPerCarton: 144,
    innName: 'Condom, male', emlListed: false,
  },
  {
    name: 'Condoms, Male Youth — Banana (Yellow), Pack of 144',
    sku: 'RT75-03-003', category: ProductCategory.MALE_CONDOM,
    tenderRef: 'RT75-2025', manufacturer: null, countryOfOrigin: null,
    shelfLifeDays: 1825, unitOfMeasure: 'PACK', unitsPerCarton: 144,
    innName: 'Condom, male', emlListed: false,
  },
  {
    name: 'Condoms, Male Youth — Strawberry (Red), Pack of 144',
    sku: 'RT75-03-004', category: ProductCategory.MALE_CONDOM,
    tenderRef: 'RT75-2025', manufacturer: null, countryOfOrigin: null,
    shelfLifeDays: 1825, unitOfMeasure: 'PACK', unitsPerCarton: 144,
    innName: 'Condom, male', emlListed: false,
  },
  // ── Female Condoms (Single unit) ──
  {
    name: 'Condoms, Female — Strawberry (Red), Single',
    sku: 'RT75-04-001', category: ProductCategory.FEMALE_CONDOM,
    tenderRef: 'RT75-2025', manufacturer: null, countryOfOrigin: null,
    shelfLifeDays: 1825, unitOfMeasure: 'EACH', unitsPerCarton: 1,
    innName: 'Condom, female', emlListed: false,
  },
  {
    name: 'Condoms, Female — Vanilla (Cream), Single',
    sku: 'RT75-04-002', category: ProductCategory.FEMALE_CONDOM,
    tenderRef: 'RT75-2025', manufacturer: null, countryOfOrigin: null,
    shelfLifeDays: 1825, unitOfMeasure: 'EACH', unitsPerCarton: 1,
    innName: 'Condom, female', emlListed: false,
  },
  {
    name: 'Condoms, Female — Caramel (Nude/Brown), Single',
    sku: 'RT75-04-003', category: ProductCategory.FEMALE_CONDOM,
    tenderRef: 'RT75-2025', manufacturer: null, countryOfOrigin: null,
    shelfLifeDays: 1825, unitOfMeasure: 'EACH', unitsPerCarton: 1,
    innName: 'Condom, female', emlListed: false,
  },
]

// ─── RT75-2025 SUPPLIERS (25 awarded bidders) ────────────────────────────────
// Source: RT75-2025 Contract Pricing Schedule & Quantities Allocation Sheet.
// supplierCode matches the alphabetical order from the quantities spreadsheet.
// saLocalManufacturer=true: Promed (85% local) and IHPS (85% local) — §4 local
// content compliance requires ≥50% of male/youth quantities from these two.

const RT75_SUPPLIERS = [
  // ── SA Local Manufacturers (priority ordering for §4 compliance) ──────────
  {
    supplierCode: 'RT75-002',
    name: 'Promed Technologies (Pty) Ltd',
    contactEmail: null,
    saLocalManufacturer: true,
    csdNumber: 'MAAA0100002',
    bbbeeLevel: BbbeeLevel.LEVEL_1,
  },
  {
    supplierCode: 'RT75-003',
    name: 'International Health Pharmaceutical Suppliers (Pty) Ltd',
    contactEmail: null,
    saLocalManufacturer: true,
    csdNumber: 'MAAA0100003',
    bbbeeLevel: BbbeeLevel.LEVEL_1,
  },
  // ── Import Suppliers ──────────────────────────────────────────────────────
  { supplierCode: 'RT75-001', name: 'Medi-Core Technologies (Pty) Ltd',             saLocalManufacturer: false, contactEmail: null, csdNumber: 'MAAA0100001', bbbeeLevel: BbbeeLevel.LEVEL_2  },
  { supplierCode: 'RT75-004', name: 'Medtex SA (Pty) Ltd',                          saLocalManufacturer: false, contactEmail: null, csdNumber: 'MAAA0100004', bbbeeLevel: BbbeeLevel.LEVEL_2  },
  { supplierCode: 'RT75-005', name: 'Ikhaka Medical (Pty) Ltd',                     saLocalManufacturer: false, contactEmail: null, csdNumber: 'MAAA0100005', bbbeeLevel: BbbeeLevel.LEVEL_3  },
  { supplierCode: 'RT75-006', name: 'Sebenzani Trading (Pty) Ltd',                  saLocalManufacturer: false, contactEmail: null, csdNumber: 'MAAA0100006', bbbeeLevel: BbbeeLevel.EME      },
  { supplierCode: 'RT75-007', name: 'Meddreg Technology cc',                        saLocalManufacturer: false, contactEmail: null, csdNumber: 'MAAA0100007', bbbeeLevel: BbbeeLevel.LEVEL_4  },
  { supplierCode: 'RT75-008', name: 'Medilac Group (Pty) Ltd',                      saLocalManufacturer: false, contactEmail: null, csdNumber: 'MAAA0100008', bbbeeLevel: BbbeeLevel.LEVEL_3  },
  { supplierCode: 'RT75-009', name: 'Chemical World (Pty) Ltd',                     saLocalManufacturer: false, contactEmail: null, csdNumber: 'MAAA0100009', bbbeeLevel: BbbeeLevel.LEVEL_2  },
  { supplierCode: 'RT75-010', name: '1 Stop Medical Supplies cc',                   saLocalManufacturer: false, contactEmail: null, csdNumber: 'MAAA0100010', bbbeeLevel: BbbeeLevel.EME      },
  { supplierCode: 'RT75-011', name: 'Crystal Pier Trading 148 (Pty) Ltd',           saLocalManufacturer: false, contactEmail: null, csdNumber: 'MAAA0100011', bbbeeLevel: BbbeeLevel.LEVEL_4  },
  { supplierCode: 'RT75-012', name: 'Unami Solutions (Pty) Ltd',                    saLocalManufacturer: false, contactEmail: null, csdNumber: 'MAAA0100012', bbbeeLevel: BbbeeLevel.LEVEL_3  },
  { supplierCode: 'RT75-013', name: 'Quality Medical (Pty) Ltd',                    saLocalManufacturer: false, contactEmail: null, csdNumber: 'MAAA0100013', bbbeeLevel: BbbeeLevel.LEVEL_2  },
  { supplierCode: 'RT75-014', name: 'Modiga Med (Pty) Ltd',                         saLocalManufacturer: false, contactEmail: null, csdNumber: 'MAAA0100014', bbbeeLevel: BbbeeLevel.LEVEL_4  },
  { supplierCode: 'RT75-015', name: 'Evergreen Latex cc',                           saLocalManufacturer: false, contactEmail: null, csdNumber: 'MAAA0100015', bbbeeLevel: BbbeeLevel.QSE      },
  { supplierCode: 'RT75-016', name: 'Zwanga Tor (Pty) Ltd',                         saLocalManufacturer: false, contactEmail: null, csdNumber: 'MAAA0100016', bbbeeLevel: BbbeeLevel.LEVEL_3  },
  { supplierCode: 'RT75-017', name: 'Biocor Hospital Supplies (Pty) Ltd',           saLocalManufacturer: false, contactEmail: null, csdNumber: 'MAAA0100017', bbbeeLevel: BbbeeLevel.LEVEL_2  },
  { supplierCode: 'RT75-018', name: 'Medproc Marketing cc',                         saLocalManufacturer: false, contactEmail: null, csdNumber: 'MAAA0100018', bbbeeLevel: BbbeeLevel.QSE      },
  { supplierCode: 'RT75-019', name: 'Access Medical (Pty) Ltd',                     saLocalManufacturer: false, contactEmail: null, csdNumber: 'MAAA0100019', bbbeeLevel: BbbeeLevel.LEVEL_3  },
  { supplierCode: 'RT75-020', name: 'Abafazi Healthcare Services (Pty) Ltd',        saLocalManufacturer: false, contactEmail: null, csdNumber: 'MAAA0100020', bbbeeLevel: BbbeeLevel.EME      },
  { supplierCode: 'RT75-021', name: 'Unicore Holdings (Pty) Ltd',                   saLocalManufacturer: false, contactEmail: null, csdNumber: 'MAAA0100021', bbbeeLevel: BbbeeLevel.LEVEL_4  },
  { supplierCode: 'RT75-022', name: 'Supra Healthcare Johannesburg (Pty) Ltd',      saLocalManufacturer: false, contactEmail: null, csdNumber: 'MAAA0100022', bbbeeLevel: BbbeeLevel.LEVEL_3  },
  { supplierCode: 'RT75-023', name: 'Zwashu Holdings (trading as Zwashu Health)',   saLocalManufacturer: false, contactEmail: null, csdNumber: 'MAAA0100023', bbbeeLevel: BbbeeLevel.EME      },
  // ── Empuma Batho Pele JV (operator) ──────────────────────────────────────
  {
    supplierCode: 'RT75-024',
    name: 'Empuma Batho Pele Joint Venture',
    contactEmail: 'cindy@empuma.co.za',
    saLocalManufacturer: false,
    csdNumber: 'MAAA0100024',
    bbbeeLevel: BbbeeLevel.LEVEL_2,
  },
  { supplierCode: 'RT75-025', name: 'Unitrade 1032 cc',                             saLocalManufacturer: false, contactEmail: null, csdNumber: 'MAAA0100025', bbbeeLevel: BbbeeLevel.LEVEL_4  },
]

// ─── CONTRACT LINES ────────────────────────────────────────────────────────────
// Source: RT75-2025 Contract Pricing Schedule (actual awarded prices, incl. VAT).
// Prices are in ZAR per pack/unit as per the schedule.
// localContentPct: 85 = SA manufacturer; 0 = imported.
// Male condom prices (RT75-02-001) are used as the base for all male variants
// since prices are consistent across scents per supplier per contract.

type ContractLineInput = {
  supplierCode: string
  sku: string
  unitPriceZar: number
  localContentPct: number
}

// Male condom pack pricing per supplier (RT75-02-001 through RT75-02-004 same price)
const MALE_CONDOM_200_PRICES: Record<string, { price: number; localPct: number }> = {
  'RT75-001': { price: 133.25, localPct: 0  }, // Medi-Core
  'RT75-002': { price: 184.00, localPct: 85 }, // Promed (SA)
  'RT75-003': { price: 185.00, localPct: 85 }, // IHPS (SA)
  'RT75-004': { price: 108.88, localPct: 0  }, // Medtex SA
  'RT75-005': { price: 112.33, localPct: 0  }, // Ikhaka
  'RT75-006': { price: 119.75, localPct: 0  }, // Sebenzani
  'RT75-007': { price: 126.90, localPct: 0  }, // Meddreg
  'RT75-008': { price: 126.96, localPct: 0  }, // Medilac
  'RT75-009': { price: 128.80, localPct: 0  }, // Chemical World
  'RT75-010': { price: 129.15, localPct: 0  }, // 1 Stop
  'RT75-011': { price: 129.99, localPct: 0  }, // Crystal Pier
  'RT75-012': { price: 131.00, localPct: 0  }, // Unami
  'RT75-013': { price: 134.00, localPct: 0  }, // Quality Medical
  'RT75-014': { price: 134.29, localPct: 0  }, // Modiga
  'RT75-015': { price: 134.34, localPct: 0  }, // Evergreen
  'RT75-016': { price: 134.75, localPct: 0  }, // Zwanga Tor
  'RT75-017': { price: 134.76, localPct: 0  }, // Biocor
  'RT75-018': { price: 135.80, localPct: 0  }, // Medproc
  'RT75-019': { price: 136.74, localPct: 0  }, // Access
  'RT75-020': { price: 139.94, localPct: 0  }, // Abafazi
  'RT75-021': { price: 139.95, localPct: 0  }, // Unicore
  'RT75-022': { price: 139.97, localPct: 0  }, // Supra (estimated — no string cell)
  'RT75-023': { price: 139.98, localPct: 0  }, // Zwashu (estimated)
  'RT75-024': { price: 140.00, localPct: 0  }, // Empuma (Cupid Ltd, India)
  'RT75-025': { price: 128.45, localPct: 0  }, // Unitrade
}

// Female condom pricing (RT75-04-001 through RT75-04-003)
// Not all 25 suppliers bid on female condoms — seed the key ones
const FEMALE_CONDOM_PRICES: Record<string, { price: number; localPct: number }> = {
  'RT75-004': { price: 9.45,  localPct: 0 }, // Medtex SA
  'RT75-005': { price: 9.69,  localPct: 0 }, // Ikhaka
  'RT75-006': { price: 9.87,  localPct: 0 }, // Sebenzani
  'RT75-008': { price: 9.95,  localPct: 0 }, // Medilac
  'RT75-010': { price: 9.96,  localPct: 0 }, // 1 Stop
  'RT75-012': { price: 10.00, localPct: 0 }, // Unami
  'RT75-013': { price: 10.25, localPct: 0 }, // Quality Medical
  'RT75-015': { price: 10.70, localPct: 0 }, // Evergreen
  'RT75-019': { price: 10.80, localPct: 0 }, // Access
  'RT75-024': { price: 9.95,  localPct: 0 }, // Empuma (Cupid Ltd)
  'RT75-025': { price: 9.99,  localPct: 0 }, // Unitrade
}

function buildContractLines(): ContractLineInput[] {
  const lines: ContractLineInput[] = []
  const malePack200Skus = ['RT75-02-001','RT75-02-002','RT75-02-003','RT75-02-004']
  const malePack144Skus = ['RT75-03-001','RT75-03-002','RT75-03-003','RT75-03-004']
  const femaleSingleSkus = ['RT75-04-001','RT75-04-002','RT75-04-003']

  for (const [code, p] of Object.entries(MALE_CONDOM_200_PRICES)) {
    for (const sku of malePack200Skus) {
      lines.push({ supplierCode: code, sku, unitPriceZar: p.price, localContentPct: p.localPct })
    }
    // Youth pack (144) — same supplier, slightly lower price per unit, different pack
    // Approximate: Promed R160/pack, others proportionally scaled
    const youthPrice = code === 'RT75-002' ? 160.00
                     : code === 'RT75-003' ? 161.00
                     : parseFloat((p.price * 0.88).toFixed(2))
    for (const sku of malePack144Skus) {
      lines.push({ supplierCode: code, sku, unitPriceZar: youthPrice, localContentPct: p.localPct })
    }
  }

  for (const [code, p] of Object.entries(FEMALE_CONDOM_PRICES)) {
    for (const sku of femaleSingleSkus) {
      lines.push({ supplierCode: code, sku, unitPriceZar: p.price, localContentPct: p.localPct })
    }
  }

  return lines
}

// ─── GAUTENG PILOT FACILITIES ─────────────────────────────────────────────────

type FacilityInput = {
  name: string; facilityCode: string; type: FacilityType; tier: FacilityTier
  districtCode: string; address: string; latitude: number; longitude: number
}

const GAUTENG_FACILITIES: FacilityInput[] = [
  // ── City of Tshwane (GT002) ───
  { name: 'Kalafong Provincial Tertiary Hospital',   facilityCode: 'GP-KAL-001', type: FacilityType.TERTIARY_HOSPITAL,       tier: FacilityTier.PRIORITY,  districtCode: 'GT002', address: 'Kalafong Drive, Atteridgeville, Pretoria, 0008', latitude: -25.8125, longitude: 27.9258 },
  { name: 'Tshwane District Hospital',               facilityCode: 'GP-TDH-002', type: FacilityType.DISTRICT_HOSPITAL,        tier: FacilityTier.PRIORITY,  districtCode: 'GT002', address: 'Dr Savage Road, Capital Park, Pretoria, 0001',    latitude: -25.7028, longitude: 28.1748 },
  { name: 'Atteridgeville Community Health Centre',  facilityCode: 'GP-ATT-003', type: FacilityType.COMMUNITY_HEALTH_CENTRE,  tier: FacilityTier.STANDARD,  districtCode: 'GT002', address: 'Hlabi Street, Atteridgeville, Pretoria, 0008',    latitude: -25.8047, longitude: 27.9108 },
  { name: 'Soshanguve Community Health Centre',      facilityCode: 'GP-SOS-004', type: FacilityType.COMMUNITY_HEALTH_CENTRE,  tier: FacilityTier.STANDARD,  districtCode: 'GT002', address: 'Block H, Soshanguve, Pretoria, 0152',             latitude: -25.5267, longitude: 28.0875 },
  { name: 'Laudium Community Health Centre',         facilityCode: 'GP-LAU-005', type: FacilityType.COMMUNITY_HEALTH_CENTRE,  tier: FacilityTier.STANDARD,  districtCode: 'GT002', address: 'Lenchen Avenue North, Laudium, Pretoria, 0037',   latitude: -25.8283, longitude: 28.1041 },
  { name: 'Mamelodi Hospital',                       facilityCode: 'GP-MAM-006', type: FacilityType.DISTRICT_HOSPITAL,        tier: FacilityTier.STANDARD,  districtCode: 'GT002', address: 'Mkhize Street, Mamelodi East, Pretoria, 0122',   latitude: -25.7098, longitude: 28.4006 },
  { name: 'Nellmapius Clinic',                       facilityCode: 'GP-NEL-007', type: FacilityType.CLINIC,                   tier: FacilityTier.STANDARD,  districtCode: 'GT002', address: 'Nellmapius Drive, Nellmapius, Pretoria, 0122',   latitude: -25.7450, longitude: 28.3525 },
  { name: 'Mamelodi East Clinic',                    facilityCode: 'GP-MAE-008', type: FacilityType.CLINIC,                   tier: FacilityTier.STANDARD,  districtCode: 'GT002', address: 'Extension 8, Mamelodi East, Pretoria, 0122',     latitude: -25.7150, longitude: 28.4150 },
  { name: 'Zithobeni Clinic',                        facilityCode: 'GP-ZIT-009', type: FacilityType.CLINIC,                   tier: FacilityTier.REMOTE,    districtCode: 'GT002', address: 'Zithobeni, Bronkhorstspruit, 1020',              latitude: -25.7869, longitude: 28.7466 },
  { name: 'Soshanguve Block H Clinic',               facilityCode: 'GP-SBH-010', type: FacilityType.CLINIC,                   tier: FacilityTier.STANDARD,  districtCode: 'GT002', address: 'Block H, Soshanguve, Pretoria, 0152',             latitude: -25.5317, longitude: 28.0917 },
  // ── City of Johannesburg (GT011) ───
  { name: 'Chris Hani Baragwanath Academic Hospital', facilityCode: 'GP-CHB-011', type: FacilityType.TERTIARY_HOSPITAL,      tier: FacilityTier.PRIORITY,  districtCode: 'GT011', address: 'Bara Road, Soweto, Johannesburg, 1864',          latitude: -26.2667, longitude: 27.9333 },
  { name: 'Helen Joseph Hospital',                   facilityCode: 'GP-HJH-012', type: FacilityType.REGIONAL_HOSPITAL,        tier: FacilityTier.PRIORITY,  districtCode: 'GT011', address: 'Perth Road, Auckland Park, Johannesburg, 2092', latitude: -26.1797, longitude: 27.9903 },
  { name: 'Hillbrow Community Health Centre',        facilityCode: 'GP-HIL-013', type: FacilityType.COMMUNITY_HEALTH_CENTRE,  tier: FacilityTier.PRIORITY,  districtCode: 'GT011', address: 'Esselen Street, Hillbrow, Johannesburg, 2001',  latitude: -26.1944, longitude: 28.0444 },
  { name: 'Alexandra Community Health Centre',       facilityCode: 'GP-ALE-014', type: FacilityType.COMMUNITY_HEALTH_CENTRE,  tier: FacilityTier.PRIORITY,  districtCode: 'GT011', address: '3rd Avenue, Alexandra, Johannesburg, 2090',     latitude: -26.1000, longitude: 28.0917 },
  { name: 'Lenasia South Community Health Centre',   facilityCode: 'GP-LEN-015', type: FacilityType.COMMUNITY_HEALTH_CENTRE,  tier: FacilityTier.STANDARD,  districtCode: 'GT011', address: 'Phase 1, Lenasia South, Johannesburg, 1820',   latitude: -26.3533, longitude: 27.8100 },
  { name: 'Diepkloof Clinic',                        facilityCode: 'GP-DIE-016', type: FacilityType.CLINIC,                   tier: FacilityTier.STANDARD,  districtCode: 'GT011', address: 'Zone 3, Diepkloof, Soweto, 1864',               latitude: -26.2333, longitude: 27.9167 },
  { name: 'Orlando East Clinic',                     facilityCode: 'GP-ORL-017', type: FacilityType.CLINIC,                   tier: FacilityTier.STANDARD,  districtCode: 'GT011', address: 'Mooki Street, Orlando East, Soweto, 1804',      latitude: -26.2450, longitude: 27.8950 },
  { name: 'Devland Clinic',                          facilityCode: 'GP-DEV-018', type: FacilityType.CLINIC,                   tier: FacilityTier.STANDARD,  districtCode: 'GT011', address: 'Devland, Soweto, Johannesburg, 1810',           latitude: -26.2850, longitude: 27.8950 },
  { name: 'Doornkop Clinic',                         facilityCode: 'GP-DOO-019', type: FacilityType.CLINIC,                   tier: FacilityTier.STANDARD,  districtCode: 'GT011', address: 'Doornkop, Soweto, Johannesburg, 1864',          latitude: -26.2617, longitude: 27.8433 },
  { name: 'Cosmo City Clinic',                       facilityCode: 'GP-COS-020', type: FacilityType.CLINIC,                   tier: FacilityTier.STANDARD,  districtCode: 'GT011', address: 'Cosmo City, Johannesburg, 2188',                latitude: -26.0433, longitude: 27.9583 },
  // ── Ekurhuleni (GT013) ───
  { name: 'Tembisa Provincial Tertiary Hospital',    facilityCode: 'GP-TEM-021', type: FacilityType.TERTIARY_HOSPITAL,        tier: FacilityTier.PRIORITY,  districtCode: 'GT013', address: 'Hospital Street, Tembisa, Ekurhuleni, 1628',    latitude: -26.0000, longitude: 28.2167 },
  { name: 'Thelle Mogoerane Regional Hospital',      facilityCode: 'GP-TML-022', type: FacilityType.REGIONAL_HOSPITAL,        tier: FacilityTier.PRIORITY,  districtCode: 'GT013', address: 'Vosloorus Extension 28, Ekurhuleni, 1475',     latitude: -26.3717, longitude: 28.2800 },
  { name: 'Pholosong Hospital',                      facilityCode: 'GP-PHO-023', type: FacilityType.DISTRICT_HOSPITAL,        tier: FacilityTier.STANDARD,  districtCode: 'GT013', address: '1067 Ndaba Street, Tsakane, Brakpan, 1550',   latitude: -26.3667, longitude: 28.3500 },
  { name: 'Natalspruit Hospital',                    facilityCode: 'GP-NAT-024', type: FacilityType.REGIONAL_HOSPITAL,        tier: FacilityTier.STANDARD,  districtCode: 'GT013', address: 'Tokoza, Alberton, Ekurhuleni, 1426',           latitude: -26.3500, longitude: 28.1833 },
  { name: 'Kempton Park Community Health Centre',    facilityCode: 'GP-KEM-025', type: FacilityType.COMMUNITY_HEALTH_CENTRE,  tier: FacilityTier.STANDARD,  districtCode: 'GT013', address: 'Pretoria Road, Kempton Park, Ekurhuleni, 1619', latitude: -26.1000, longitude: 28.2333 },
  { name: 'Daveyton Community Health Centre',        facilityCode: 'GP-DAV-026', type: FacilityType.COMMUNITY_HEALTH_CENTRE,  tier: FacilityTier.STANDARD,  districtCode: 'GT013', address: 'Zone 5, Daveyton, Ekurhuleni, 1520',           latitude: -26.1333, longitude: 28.4167 },
  { name: 'Phola Park Community Health Centre',      facilityCode: 'GP-PPA-027', type: FacilityType.COMMUNITY_HEALTH_CENTRE,  tier: FacilityTier.STANDARD,  districtCode: 'GT013', address: 'Phola Park, Thokoza, Ekurhuleni, 1426',        latitude: -26.3817, longitude: 28.3583 },
  { name: 'Boksburg North Clinic',                   facilityCode: 'GP-BOK-028', type: FacilityType.CLINIC,                   tier: FacilityTier.STANDARD,  districtCode: 'GT013', address: 'Leander Road, Boksburg North, Ekurhuleni, 1459', latitude: -26.2167, longitude: 28.2500 },
  { name: 'Khumalo Clinic',                          facilityCode: 'GP-KHU-029', type: FacilityType.CLINIC,                   tier: FacilityTier.STANDARD,  districtCode: 'GT013', address: 'Khumalo, Tembisa, Ekurhuleni, 1628',           latitude: -25.9950, longitude: 28.1983 },
  { name: 'Etwatwa Clinic',                          facilityCode: 'GP-ETW-030', type: FacilityType.CLINIC,                   tier: FacilityTier.STANDARD,  districtCode: 'GT013', address: 'Etwatwa, Daveyton, Ekurhuleni, 1520',          latitude: -26.1267, longitude: 28.4433 },
  // ── West Rand (DC48) ───
  { name: 'Leratong Hospital',                       facilityCode: 'GP-LER-031', type: FacilityType.REGIONAL_HOSPITAL,        tier: FacilityTier.PRIORITY,  districtCode: 'DC48', address: 'Chamdor, Krugersdorp, West Rand, 1739',         latitude: -26.1600, longitude: 27.8317 },
  { name: 'Krugersdorp District Hospital',           facilityCode: 'GP-KRU-032', type: FacilityType.DISTRICT_HOSPITAL,        tier: FacilityTier.STANDARD,  districtCode: 'DC48', address: 'Monument Street, Krugersdorp, West Rand, 1739', latitude: -26.1000, longitude: 27.7667 },
  { name: 'Carltonville Community Health Centre',    facilityCode: 'GP-CAR-033', type: FacilityType.COMMUNITY_HEALTH_CENTRE,  tier: FacilityTier.STANDARD,  districtCode: 'DC48', address: 'Carletonville, West Rand, 2499',                latitude: -26.3650, longitude: 27.4017 },
  { name: 'Bekkersdal Community Health Centre',      facilityCode: 'GP-BEK-034', type: FacilityType.COMMUNITY_HEALTH_CENTRE,  tier: FacilityTier.STANDARD,  districtCode: 'DC48', address: 'Bekkersdal, Westonaria, West Rand, 1779',       latitude: -26.3500, longitude: 27.6333 },
  { name: 'Randfontein Community Health Centre',     facilityCode: 'GP-RAN-035', type: FacilityType.COMMUNITY_HEALTH_CENTRE,  tier: FacilityTier.STANDARD,  districtCode: 'DC48', address: 'Randfontein, West Rand, 1759',                  latitude: -26.2000, longitude: 27.7000 },
  { name: 'Kagiso Clinic',                           facilityCode: 'GP-KAG-036', type: FacilityType.CLINIC,                   tier: FacilityTier.STANDARD,  districtCode: 'DC48', address: 'Kagiso, Krugersdorp, West Rand, 1739',          latitude: -26.1817, longitude: 27.8150 },
  { name: 'Westonaria Clinic',                       facilityCode: 'GP-WES-037', type: FacilityType.CLINIC,                   tier: FacilityTier.STANDARD,  districtCode: 'DC48', address: 'Westonaria, West Rand, 1779',                   latitude: -26.3167, longitude: 27.6517 },
  { name: 'Munsieville Clinic',                      facilityCode: 'GP-MUN-038', type: FacilityType.CLINIC,                   tier: FacilityTier.STANDARD,  districtCode: 'DC48', address: 'Munsieville, Krugersdorp, West Rand, 1739',     latitude: -26.1117, longitude: 27.7883 },
  { name: 'Lawley Clinic',                           facilityCode: 'GP-LAW-039', type: FacilityType.CLINIC,                   tier: FacilityTier.STANDARD,  districtCode: 'DC48', address: 'Lawley, Lenasia, West Rand, 1820',              latitude: -26.3317, longitude: 27.8483 },
  { name: 'Dobsonville Clinic',                      facilityCode: 'GP-DOB-040', type: FacilityType.CLINIC,                   tier: FacilityTier.STANDARD,  districtCode: 'DC48', address: 'Dobsonville, Soweto, West Rand, 1863',          latitude: -26.2083, longitude: 27.8533 },
  // ── Sedibeng (DC42) ───
  { name: 'Sebokeng Hospital',                       facilityCode: 'GP-SEB-041', type: FacilityType.REGIONAL_HOSPITAL,        tier: FacilityTier.PRIORITY,  districtCode: 'DC42', address: 'Sebokeng, Emfuleni, Sedibeng, 1983',            latitude: -26.5800, longitude: 27.8000 },
  { name: 'Kopanong Hospital',                       facilityCode: 'GP-KOP-042', type: FacilityType.DISTRICT_HOSPITAL,        tier: FacilityTier.STANDARD,  districtCode: 'DC42', address: 'Hospital Street, Vereeniging, Sedibeng, 1930', latitude: -26.5350, longitude: 27.8550 },
  { name: 'Heidelberg Hospital',                     facilityCode: 'GP-HEI-043', type: FacilityType.DISTRICT_HOSPITAL,        tier: FacilityTier.STANDARD,  districtCode: 'DC42', address: 'Hospital Road, Heidelberg, Lesedi, 1441',       latitude: -26.5133, longitude: 28.3567 },
  { name: 'Evaton Community Health Centre',          facilityCode: 'GP-EVA-044', type: FacilityType.COMMUNITY_HEALTH_CENTRE,  tier: FacilityTier.STANDARD,  districtCode: 'DC42', address: 'Evaton West, Emfuleni, Sedibeng, 1984',         latitude: -26.5367, longitude: 27.8050 },
  { name: 'Vanderbijlpark Community Health Centre',  facilityCode: 'GP-VAN-045', type: FacilityType.COMMUNITY_HEALTH_CENTRE,  tier: FacilityTier.STANDARD,  districtCode: 'DC42', address: 'Vanderbijlpark, Emfuleni, Sedibeng, 1911',      latitude: -26.7067, longitude: 27.8417 },
  { name: 'Sharpeville Clinic',                      facilityCode: 'GP-SHA-046', type: FacilityType.CLINIC,                   tier: FacilityTier.STANDARD,  districtCode: 'DC42', address: 'Sharpeville, Emfuleni, Sedibeng, 1930',         latitude: -26.5517, longitude: 27.7983 },
  { name: 'Bophelong Clinic',                        facilityCode: 'GP-BOP-047', type: FacilityType.CLINIC,                   tier: FacilityTier.STANDARD,  districtCode: 'DC42', address: 'Bophelong, Vanderbijlpark, Sedibeng, 1911',     latitude: -26.6700, longitude: 27.8200 },
  { name: 'Meyerton Clinic',                         facilityCode: 'GP-MEY-048', type: FacilityType.CLINIC,                   tier: FacilityTier.STANDARD,  districtCode: 'DC42', address: 'Meyerton, Midvaal, Sedibeng, 1961',             latitude: -26.5600, longitude: 28.0100 },
  { name: 'Lester Mntambo Community Health Centre',  facilityCode: 'GP-LMN-049', type: FacilityType.COMMUNITY_HEALTH_CENTRE,  tier: FacilityTier.STANDARD,  districtCode: 'DC42', address: 'Boipatong, Vanderbijlpark, Sedibeng, 1911',     latitude: -26.6800, longitude: 27.8483 },
  { name: 'Tshepong Clinic',                         facilityCode: 'GP-TSH-050', type: FacilityType.CLINIC,                   tier: FacilityTier.STANDARD,  districtCode: 'DC42', address: 'Tshepong, Sebokeng, Sedibeng, 1983',            latitude: -26.5900, longitude: 27.8133 },
]

// ─── PROGRAMMES ──────────────────────────────────────────────────────────────
// Seed canonical programme records so the programme picker has real data.
// Upserted on contractRef (unique) — idempotent on re-run.

const PROGRAMMES = [
  {
    contractRef:   'RT75-2025',
    name:          'RT75-2025 National Condom Programme',
    shortName:     'RT75-2025',
    sector:        ProgrammeSector.HEALTH,
    status:        ProgrammeStatus.ACTIVE,
    contractStart: new Date('2024-04-01'),
    contractEnd:   new Date('2027-03-31'),
  },
  {
    contractRef:   'NACOSA-ARV-2025',
    name:          'NACOSA ARV Programme',
    shortName:     'NACOSA ARV',
    sector:        ProgrammeSector.HEALTH,
    status:        ProgrammeStatus.ACTIVE,
    contractStart: new Date('2025-01-01'),
    contractEnd:   new Date('2025-12-31'),
  },
]

// ─── TEST USERS (dev / staging only) ─────────────────────────────────────────
// These UserProfile rows require matching Supabase auth.users rows.
// For local dev: create via `supabase auth admin create-user` or the Supabase
// dashboard. The id must match the auth.users.id exactly.
//
// NACOSA test PM — used to validate programme isolation:
//   only NACOSA ARV should appear in the programme picker for this account.
//
// Fixed UUID so the seed stays deterministic across environments.
const NACOSA_PM_ID = 'a1b2c3d4-e5f6-7890-abcd-ef0000000001'

// ─── MAIN ─────────────────────────────────────────────────────────────────────

async function main() {
  console.log('Seeding NHSCP database...\n')

  // Programmes
  for (const prog of PROGRAMMES) {
    await prisma.programme.upsert({
      where:  { contractRef: prog.contractRef },
      update: { name: prog.name, shortName: prog.shortName, sector: prog.sector, status: prog.status, contractStart: prog.contractStart, contractEnd: prog.contractEnd },
      create: prog,
    })
  }
  console.log(`✓ ${PROGRAMMES.length} programmes`)

  const programmeByContractRef = Object.fromEntries(
    (await prisma.programme.findMany()).map(p => [p.contractRef, p])
  )

  // Provinces
  for (const p of PROVINCES) {
    await prisma.province.upsert({ where: { code: p.code }, update: { name: p.name }, create: p })
  }
  console.log(`✓ ${PROVINCES.length} provinces`)

  const provinceByCode = Object.fromEntries(
    (await prisma.province.findMany()).map(p => [p.code, p])
  )

  // Districts
  for (const d of DISTRICTS) {
    const province = provinceByCode[d.provinceCode]
    if (!province) throw new Error(`Province not found: ${d.provinceCode}`)
    await prisma.district.upsert({
      where: { code: d.code },
      update: { name: d.name, provinceId: province.id },
      create: { name: d.name, code: d.code, provinceId: province.id },
    })
  }
  console.log(`✓ ${DISTRICTS.length} districts`)

  const districtByCode = Object.fromEntries(
    (await prisma.district.findMany()).map(d => [d.code, d])
  )

  // Municipalities
  for (const m of MUNICIPALITIES) {
    const district = districtByCode[m.districtCode]
    if (!district) throw new Error(`District not found: ${m.districtCode}`)
    await prisma.municipality.upsert({
      where: { code: m.code },
      update: { name: m.name, type: m.type, districtId: district.id },
      create: { name: m.name, code: m.code, type: m.type, districtId: district.id },
    })
  }
  console.log(`✓ ${MUNICIPALITIES.length} municipalities`)

  // Warehouses
  for (const w of WAREHOUSES) {
    const province = provinceByCode[w.provinceCode]
    if (!province) throw new Error(`Province not found: ${w.provinceCode}`)
    await prisma.warehouse.upsert({
      where: { code: w.code },
      update: { name: w.name, provinceId: province.id, address: w.address, latitude: w.latitude, longitude: w.longitude, type: w.type, active: w.active, totalCapacityCbm: w.totalCapacityCbm ?? null },
      create: { name: w.name, code: w.code, provinceId: province.id, address: w.address, latitude: w.latitude, longitude: w.longitude, type: w.type, active: w.active, totalCapacityCbm: w.totalCapacityCbm ?? null },
    })
  }
  console.log(`✓ ${WAREHOUSES.length} warehouses (${WAREHOUSES.filter(w => w.active).length} active)`)

  // Products
  for (const p of PRODUCTS) {
    await prisma.product.upsert({
      where: { sku: p.sku },
      update: { name: p.name, category: p.category, tenderRef: p.tenderRef, manufacturer: p.manufacturer, countryOfOrigin: p.countryOfOrigin, shelfLifeDays: p.shelfLifeDays, unitOfMeasure: p.unitOfMeasure, unitsPerCarton: p.unitsPerCarton, innName: p.innName ?? null, emlListed: p.emlListed },
      create: p,
    })
  }
  console.log(`✓ ${PRODUCTS.length} RT75-2025 products`)

  const productBySku = Object.fromEntries(
    (await prisma.product.findMany()).map(p => [p.sku, p])
  )

  // Suppliers (25 RT75-2025 awarded bidders)
  for (const s of RT75_SUPPLIERS) {
    await prisma.supplier.upsert({
      where: { supplierCode: s.supplierCode },
      update: { name: s.name, saLocalManufacturer: s.saLocalManufacturer, active: true, csdNumber: s.csdNumber ?? null, bbbeeLevel: s.bbbeeLevel ?? null },
      create: { name: s.name, supplierCode: s.supplierCode, saLocalManufacturer: s.saLocalManufacturer, active: true, csdNumber: s.csdNumber ?? null, bbbeeLevel: s.bbbeeLevel ?? null },
    })
  }
  console.log(`✓ ${RT75_SUPPLIERS.length} RT75-2025 suppliers (${RT75_SUPPLIERS.filter(s => s.saLocalManufacturer).length} SA local manufacturers)`)

  const supplierByCode = Object.fromEntries(
    (await prisma.supplier.findMany()).map(s => [s.supplierCode, s])
  )

  // Contract lines
  const contractLines = buildContractLines()
  let clCreated = 0
  for (const cl of contractLines) {
    const supplier = supplierByCode[cl.supplierCode]
    const product = productBySku[cl.sku]
    if (!supplier || !product) continue
    await prisma.contractLine.upsert({
      where: { supplierId_productId: { supplierId: supplier.id, productId: product.id } },
      update: { unitPriceZar: cl.unitPriceZar, localContentPct: cl.localContentPct },
      create: { supplierId: supplier.id, productId: product.id, unitPriceZar: cl.unitPriceZar, localContentPct: cl.localContentPct },
    })
    clCreated++
  }
  console.log(`✓ ${clCreated} contract lines`)

  // Facilities
  for (const f of GAUTENG_FACILITIES) {
    const district = districtByCode[f.districtCode]
    if (!district) throw new Error(`District not found: ${f.districtCode}`)
    await prisma.healthFacility.upsert({
      where: { facilityCode: f.facilityCode },
      update: { name: f.name, type: f.type, tier: f.tier, districtId: district.id, address: f.address, latitude: f.latitude, longitude: f.longitude, onboarded: true, active: true },
      create: { name: f.name, facilityCode: f.facilityCode, type: f.type, tier: f.tier, districtId: district.id, address: f.address, latitude: f.latitude, longitude: f.longitude, onboarded: true, active: true },
    })
  }
  console.log(`✓ ${GAUTENG_FACILITIES.length} Gauteng pilot facilities`)

  // Test users (dev / staging only)
  // UserProfile.id must match Supabase auth.users.id.
  // Create the auth user separately (Supabase dashboard or CLI):
  //   email: nacosa.pm@test.nhscp.co.za  password: NhscpTest2025!
  await prisma.userProfile.upsert({
    where:  { id: NACOSA_PM_ID },
    update: { email: 'nacosa.pm@test.nhscp.co.za', name: 'NACOSA Test PM', role: UserRole.PROVINCIAL_MANAGER, active: true },
    create: { id: NACOSA_PM_ID, email: 'nacosa.pm@test.nhscp.co.za', name: 'NACOSA Test PM', role: UserRole.PROVINCIAL_MANAGER, active: true },
  })
  console.log('✓ NACOSA test PM user profile')

  // UserProgrammeAccess: NACOSA PM → NACOSA ARV only
  const nacosaProg = programmeByContractRef['NACOSA-ARV-2025']
  if (nacosaProg) {
    await prisma.userProgrammeAccess.upsert({
      where:  { userId_programmeId: { userId: NACOSA_PM_ID, programmeId: nacosaProg.id } },
      update: { role: UserRole.PROVINCIAL_MANAGER },
      create: { userId: NACOSA_PM_ID, programmeId: nacosaProg.id, role: UserRole.PROVINCIAL_MANAGER },
    })
    console.log('✓ NACOSA test PM programme access (NACOSA ARV only)')
  }

  console.log('\nSeeding complete.')
}

main()
  .catch((e) => { console.error('Seed failed:', e); process.exit(1) })
  .finally(async () => { await prisma.$disconnect() })
