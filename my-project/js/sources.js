/* ============================================================
   sources.js — where buyer information may be found, for free.

   Every link here was opened and checked. These are real public
   directories run by the Government of India, by export promotion
   councils, or by trade bodies.

   Read the "holds" line for each one. Most of these directories
   show a company name, a city and what the company deals in.
   Most do NOT show an email address or a phone number. That is
   normal — no free and legal source gives those away in bulk.

   This app never makes up a buyer. Every record must come from
   you or from a page you opened yourself.
   ============================================================ */
window.App = window.App || {};

(function (App) {
  "use strict";

  var SOURCES = [
    {
      group: "Government directories",
      items: [
        {
          name: "APEDA Exporter Directory",
          url: "https://apeda.gov.in/exporter-directory",
          who: "Ministry of Commerce",
          holds: "Registered exporters of agricultural and processed food. Company name, address, products.",
          note: "Good starting point if you sell food, spices, grains, or processed goods."
        },
        {
          name: "APEDA Farmer Connect",
          url: "https://farmerconnect.apeda.gov.in",
          who: "Ministry of Commerce",
          holds: "Farmers, farmer groups, exporters and buyers. Business type, state, address.",
          note: "Useful for finding buyers who are also suppliers."
        },
        {
          name: "Directorate General of Foreign Trade",
          url: "https://www.dgft.gov.in",
          who: "Ministry of Commerce",
          holds: "Import-export policy, and the IEC holder records. IEC is the import-export licence number.",
          note: "An IEC number shows a firm is registered to trade across borders. You can look one up to check it."
        },
        {
          name: "Government e-Marketplace (GeM)",
          url: "https://gem.gov.in",
          who: "Government of India",
          holds: "Government departments buying goods, and sellers who supply them.",
          note: "If you want government orders, this is where they are published. Sellers must register."
        },
        {
          name: "India Trade Portal",
          url: "https://www.indiantradeportal.in",
          who: "Ministry of Commerce",
          holds: "Import and export rules, duties, and market information by product and country.",
          note: "Not a buyer list. It tells you which countries buy a product, and how much they import."
        },
        {
          name: "MSME / Udyam",
          url: "https://udyamregistration.gov.in",
          who: "Ministry of Micro, Small and Medium Enterprises",
          holds: "Registration of small businesses. A Udyam number shows a firm is a registered small business.",
          note: "You can ask a buyer for their Udyam number, the same way you ask for a GSTIN."
        }
      ]
    },
    {
      group: "Export promotion councils",
      items: [
        {
          name: "FIEO — Federation of Indian Export Organisations",
          url: "https://fieo.org",
          who: "Apex body of all export promotion councils",
          holds: "Member exporter directory, and contacts for every council.",
          note: "The umbrella body. If you do not know which council fits your product, start here."
        },
        {
          name: "EEPC India — engineering",
          url: "https://www.eepcindia.org",
          who: "Export Promotion Council for engineering",
          holds: "Member directory of engineering exporters. Machines, parts, tools, metal goods.",
          note: "Membership is needed for some parts of the site. The public directory is open."
        },
        {
          name: "TEXPROCIL — cotton textiles",
          url: "https://www.texprocil.org",
          who: "The Cotton Textiles Export Promotion Council",
          holds: "Member directory of cotton yarn, fabric and made-up exporters.",
          note: "Also useful for home textiles and cotton garments."
        },
        {
          name: "CHEMEXCIL — chemicals and cosmetics",
          url: "https://www.chemexcil.in",
          who: "Basic Chemicals, Cosmetics and Dyes Export Promotion Council",
          holds: "Member directory of dye, chemical, cosmetic and soap exporters.",
          note: "Covers dyes, pigments, soaps, essential oils and cosmetics."
        },
        {
          name: "Pharmexcil — pharmaceuticals",
          url: "https://www.pharmexcil.com",
          who: "Pharmaceuticals Export Promotion Council",
          holds: "Member directory of medicine, bulk drug and medical device exporters.",
          note: "Useful for pharma, nutraceutical and medical device trade."
        },
        {
          name: "GJEPC — gems and jewellery",
          url: "https://www.gjepc.org",
          who: "Gems and Jewellery Export Promotion Council",
          holds: "Member directory of gem, diamond and jewellery firms.",
          note: "Also covers lab-grown diamonds and jewellery machinery."
        },
        {
          name: "MPEDA — marine products",
          url: "https://www.mpeda.gov.in",
          who: "Marine Products Export Development Authority",
          holds: "Registered seafood exporters and processing plants, with addresses.",
          note: "The exporter list shows plant addresses and the products each one handles."
        },
        {
          name: "Spices Board India",
          url: "https://www.indianspices.com",
          who: "Spices Board, Ministry of Commerce",
          holds: "Registered spice exporters and importers, by spice.",
          note: "Pick a spice, then see who exports it."
        },
        {
          name: "Council for Leather Exports",
          url: "https://www.leatherindia.org",
          who: "Council for Leather Exports",
          holds: "Member directory of leather, footwear and leather goods firms.",
          note: "Covers finished leather, footwear and leather accessories."
        }
      ]
    },
    {
      group: "Checking a company",
      items: [
        {
          name: "GST portal — Search Taxpayer",
          url: "https://services.gst.gov.in/services/searchtp",
          who: "GST Network",
          holds: "Whether a GSTIN is real, who it belongs to, and whether it is still active.",
          note: "There is a captcha on every search, so it cannot be automated. Open it and check by hand, then mark the buyer verified here."
        },
        {
          name: "ICEGATE — Indian Customs",
          url: "https://www.icegate.gov.in",
          who: "Central Board of Indirect Taxes and Customs",
          holds: "Customs information: duty rates, shipping bill status, and the customs tariff.",
          note: "Use this to check a duty rate before you quote a landed price."
        }
      ]
    }
  ];

  App.sources = SOURCES;

})(window.App);
