var BINPrefselector_bmj = ( function () {

	// a shadow as a "promise not to touch global data and variables". Must be included to be accepted!
	var BINData = null;
	var BINInteraction = null;
	var BINParser =  null;
	var window = null;
	var document = null;

	// this function is called by the background script in order to return a properly formatted citation download link
	function formatCitationLink(metaData, link) {
		return (metaData["citation_url"].replace(/\/content.*$/,"") + "/highwire/citation/" + link.trim() + "/mendeley");
	}

  function getFallbackURL(url) {
    return (url.search(/.*\.pdf[\s]*$/i) != -1) ?  url.replace(/\/content\/bmj\//i,"/content/").replace(/[\s]*\.[\s]*full[\s]*\.[\s]*pdf[\s]*$/i,"") : null;
  }

	// these are the preferred selectors used, and may be modified. The format is "bibfield: [ [css-selector,attribute], ...],", where "attribute" can be any html tag attribute or "innerText" to get the text between <tag> and </tag>
	var prefselectorMsg = {
		citation_abstract: [ [ 'meta[name="DC.Description"]','content', true, 20000] ],
		citation_download: [ ['div.highwire-article-citation', 'data-node-nid'] ]
	};

	// finally expose selector message and link formatter
	return { prefselectorMsg: prefselectorMsg , formatCitationLink: formatCitationLink , getFallbackURL: getFallbackURL };

}());
