var BINPrefselector_oreilly = ( function () {

	// a shadow as a "promise not to touch global data and variables". Must be included to be accepted!
	var BINData = null;
	var BINInteraction = null;
	var BINParser =  null;
	var window = null;
	var document = null;

	// these are the preferred selectors used, and may be modified. The format is "bibfield: [ [css-selector,attribute], ...],", where "attribute" can be any html tag attribute or "innerText" to get the text between <tag> and </tag>
	var prefselectorMsg = { 
		citation_abstract: [ ['section#product-description','innerText',true,20000], ['div.title-description div.content div','innerText',true,20000] ],
		citation_date: [ ['div.metadata div.t-release-date','innerText'] ]
	}
	// finally expose selector message
	return { prefselectorMsg: prefselectorMsg };

}());
