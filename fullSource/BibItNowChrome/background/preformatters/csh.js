var BINPreformatter_csh = ( function () {

	// a shadow as a "promise not to touch global data and variables". Must be included to be accepted!
	var BINData = null;
	var BINInteraction = null;
	var BINParser =  null;
	var window = null;
	var document = null;
	
	//preformat raw data including raw RIS
	function preformatRawData(metaData, parser) {

	}
	
	
	//preformatting function
	function preformatData(metaData, parser) {
		metaData["citation_database"] = "Cold Spring Harbor Laboratory Press Archive";
	}

	// expose preformatting function and raw preformatting function
	return { preformatData : preformatData , preformatRawData: preformatRawData };

}());
