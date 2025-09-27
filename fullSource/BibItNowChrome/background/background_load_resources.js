( function () {
	
	// load xml for special chars, journal abbrevs and adjusters, this is, for some reason, different in Safari
	let specialCharList = new XMLHttpRequest();
	specialCharList.onreadystatechange = function() {
		if (this.readyState == 4 && this.status == 200) {
			BINData.setSpecialCharList(this.responseXML);
			BINData.increaseBackgroundState();
			
			//once special chars available, fetch generalOptions and redirection schemes from local storage and update them here. Must load format strings prior to schemes!
			const requests = [ ["generalOptions",BINData.setGeneralOptions], ["redirectionSchemeFormatStrings",BINData.setRedirectionFormatStrings],["redirectionSchemes",BINData.setRedirectionSchemes] , ["citationFormats",BINData.setCitationFormats] ];
			for (let i = 0; i<requests.length; ++i) {
				let reqString = requests[i][0];
				chrome.storage.local.get(reqString, function(options) {
						if (chrome.runtime.lastError) {
							console.error(chrome.runtime.lastError);
						} else {
							if (options != null && (options = options[reqString]) != null) {
								requests[i][1](options,1);
							}
						}
						BINData.increaseBackgroundState();
					}
				);
			}
		}
	};
	specialCharList.open("GET", "/nameResources/charTable.xml", true);
	specialCharList.responseType = 'document';
	specialCharList.send();
	
	//fetch displayOptions from local storage and update them here
	chrome.storage.local.get("displayOptions", function(options) {
			if (chrome.runtime.lastError) {
				console.error(chrome.runtime.lastError);
			} else {
				if (options != null && (options = options.displayOptions) != null) {
					BINData.setDisplayOptions(options,1);
				}
			}
			BINData.increaseBackgroundState();
		}
	);

	//load xml for journal abbreviations 
	let journalAbbrevList = new XMLHttpRequest();
	journalAbbrevList.onreadystatechange = function() {
		if (this.readyState == 4 && this.status == 200) {
			BINData.setJournalAbbrevList(this.responseXML);
			BINData.increaseBackgroundState();
		}
	};
	journalAbbrevList.open("GET", "/nameResources/journalAbbrevs.xml", true);
	journalAbbrevList.responseType = 'document';
	journalAbbrevList.send();

	//load json for url matching
	let urlSpecificAdjusterList = new XMLHttpRequest();
	urlSpecificAdjusterList.onreadystatechange = function() {
		if (this.readyState == 4 && this.status == 200) {
			//try parse to json
			let success = true, json = [];
			try {
				json = JSON.parse(this.responseText);
			} catch(exception) {
				json =  [];
				success = false;
			}
			//if successful, check list integrity
			if (success && !(BINURLMatcher.checkURLList(json))) {
				json = [];
			}
			BINData.setUrlSpecificAdjusterList(json);
			BINData.increaseBackgroundState();
		}
	};
	urlSpecificAdjusterList.open("GET", "/nameResources/urlSpecificAdjusterList.json", true);
	urlSpecificAdjusterList.responseType = 'text';
	urlSpecificAdjusterList.send();
	
	//load json for url matching
	let publisherAddressList = new XMLHttpRequest();
	publisherAddressList.onreadystatechange = function() {
		if (this.readyState == 4 && this.status == 200) {
			let json = [[],[]];
			try {
				json = JSON.parse(this.responseText);
			} catch(exception) {
				json =  [[],[]];
			}
			BINData.setPublisherAddressList(json[0]);
			BINData.setCityList(json[1]);
			BINData.increaseBackgroundState();
		}
	};
	publisherAddressList.open("GET", "/nameResources/publisherInfo.json", true);
	publisherAddressList.responseType = 'text';
	publisherAddressList.send();
	
	//load schemata
	let schemata = new XMLHttpRequest();
	schemata.onreadystatechange = function() {
		if (this.readyState == 4 && this.status == 200) {
			//try parse to json
			let json = [];
			try {
				json = JSON.parse(this.responseText);
			} catch(exception) {
				json =  [];
			}
			//TODO integrity check
			BINData.setSchemata(json);
			BINData.increaseBackgroundState();
		}
	};
	schemata.open("GET", "/nameResources/schemata.json", true);
	schemata.responseType = 'text';
	schemata.send();
}());
