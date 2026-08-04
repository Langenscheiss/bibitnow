( function () {

	// load resources, this is, for some reason, different in Safari
	// MV3: XMLHttpRequest doesn't exist in a service worker, so this uses fetch() throughout.
	// charTable.xml/journalAbbrevs.xml are loaded as pre-converted JSON (see
	// nameResources/charTable.json, nameResources/journalAbbrevs.json, and the conversion
	// script nameResources/convert_xml_to_json.py) since DOMParser is not available here either.
	// A failed fetch/parse is logged and simply never calls increaseBackgroundState() for that
	// resource, same as a non-200 XHR response did originally -- BINData.isReady() then never
	// becomes true, which is the same "silently stuck" failure mode as before (these are all
	// local, extension-bundled files that should never actually fail to load in normal operation).
	fetch(chrome.runtime.getURL('/nameResources/charTable.json'))
		.then(function(response) {
			if (response.status != 200) throw new Error('status ' + response.status);
			return response.json();
		})
		.then(function(json) {
			BINData.setSpecialCharList(json);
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
		})
		.catch(function(error) {
			console.error('[BINLoadResources] failed to load charTable.json:', error);
		});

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

	//load journal abbreviations
	fetch(chrome.runtime.getURL('/nameResources/journalAbbrevs.json'))
		.then(function(response) {
			if (response.status != 200) throw new Error('status ' + response.status);
			return response.json();
		})
		.then(function(json) {
			BINData.setJournalAbbrevList(json);
			BINData.increaseBackgroundState();
		})
		.catch(function(error) {
			console.error('[BINLoadResources] failed to load journalAbbrevs.json:', error);
		});

	//load json for url matching
	fetch(chrome.runtime.getURL('/nameResources/urlSpecificAdjusterList.json'))
		.then(function(response) {
			if (response.status != 200) throw new Error('status ' + response.status);
			return response.text();
		})
		.then(function(responseText) {
			//try parse to json
			let success = true, json = [];
			try {
				json = JSON.parse(responseText);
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
		})
		.catch(function(error) {
			console.error('[BINLoadResources] failed to load urlSpecificAdjusterList.json:', error);
		});

	//load json for url matching
	fetch(chrome.runtime.getURL('/nameResources/publisherInfo.json'))
		.then(function(response) {
			if (response.status != 200) throw new Error('status ' + response.status);
			return response.text();
		})
		.then(function(responseText) {
			let json = [[],[]];
			try {
				json = JSON.parse(responseText);
			} catch(exception) {
				json =  [[],[]];
			}
			BINData.setPublisherAddressList(json[0]);
			BINData.setCityList(json[1]);
			BINData.increaseBackgroundState();
		})
		.catch(function(error) {
			console.error('[BINLoadResources] failed to load publisherInfo.json:', error);
		});

	//load schemata
	fetch(chrome.runtime.getURL('/nameResources/schemata.json'))
		.then(function(response) {
			if (response.status != 200) throw new Error('status ' + response.status);
			return response.text();
		})
		.then(function(responseText) {
			//try parse to json
			let json = [];
			try {
				json = JSON.parse(responseText);
			} catch(exception) {
				json =  [];
			}
			//TODO integrity check
			BINData.setSchemata(json);
			BINData.increaseBackgroundState();
		})
		.catch(function(error) {
			console.error('[BINLoadResources] failed to load schemata.json:', error);
		});
}());
