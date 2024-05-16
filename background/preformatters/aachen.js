var BINPreformatter = (function () {
  function preformatRawData(metaData, parser) {
    // No operation needed for this publisher
  }

  function preformatData(metaData, parser) {
    const isCitationTypeThesis = /thesis/i.test(metaData["citation_type"]);

    if (isCitationTypeThesis) {
      metaData["citation_type"] = "thesis";
      metaData["citation_journal_title"] = "RWTH Aachen University";
      metaData["citation_publisher"] = "RWTH Aachen University";
      metaData["citation_authors"] = metaData["citation_authors"].split(/\s*;\s*/)[0];
    } else {
      metaData["citation_journal_title"] = BINResources.toTitleCase(metaData["citation_journal_title"]);
      metaData["citation_abstract"] = "";
    }

    if (metaData["query_summary"]["citation_date"] === 2) {
      metaData["citation_date"] = metaData["citation_date"]
        .replace(/^.*?created/i, "")
        .replace(/\s*,.*$/, "");
    }

    const doiMatch = metaData["citation_misc"].match(/DOI:\s*([^\s]*)/i);
    metaData["citation_doi"] = doiMatch ? doiMatch[1].replace(/URL:.*$/, "") : "";
    metaData["citation_misc"] = "";

    metaData["citation_title"] = metaData["citation_title"].replace(/\$\s*([^\s].*[^\s])\s*\$/g, "$$$1$");
    metaData["citation_database"] = "RWTH Publications";
  }

  return {
    preformatData: preformatData,
    preformatRawData: preformatRawData
  };
}());
