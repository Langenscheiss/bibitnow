//did not see how to make it a const in Safari, since Safari ?needs? to access it via the window (grrrrrr!!!!11!!)
var BINInteraction = ( function () {
	
	//variable for parsedData, in order to reuse it if it has not changed
	var parsedData = { msgType: "background_bibdata_popup" , tab_id: "" , citation_download_status: 0 };

	// example bibfield array for bibkey parsing
	const exampleBibData = Object.freeze([/*0*/"article",/*1*/"Ill Be Bach",/*2*/"Ill Be Bach",/*3*/[["Dough","Jr.","John"],["Ishnet","Ken"],["Weissenrunda","Sr.","Arnold"]],"",
					     /*5*/"Dir Gazettel",/*6*/"Dir Gazettel",/*7*/"Gaz.",/*8*/"",/*9*/"20",/*10*/"11",/*11*/"",/*12*/"1234-3039",/*13*/"1960",/*14*/"Jan",/*15*/"10.1100/testDoi",/*16*/"https://testdomain.com",/*17*/"Sun Hollymetal",/*18*/"Sun Hollymetal",/*19*/"",/*20*/"",/*21*/"",/*22*/"1960/01/23",/*23*/"1",/*24*/"42",/*25*/"",/*26*/"Friedrich Fröbel Hauptschule",
					     /*27*/"", /*28*/["J.","K.","A."], /*29*/["J.","K.","A."], /*30*/"", /*31*/["Choppaaa","Mac"], /*32*/"", /*33*/"",/*34*/"",/*35*/"January",/*36*/"2018",/*37*/"Apr",/*38*/"04",/*39*/"30",/*40*/"Sun Hollymetal",/*41*/"Friedrich Fröbel Hauptschule",/*42*/"Some database",/*43*/"SDB",/*44*/"978-TestISBN",/*45*/"",/*46*/"1",/*47*/"Gaz",/*48*/"",/*49*/"Langenscheiss",/*50*/"978-012345678-6",/*51*/"1960-01-23",/*52*/"1960-01-23",/*53*/"English",/*54*/"en",/*55*/"eng",/*56*/"eng",/*57*/"eng",/*58*/["Weissenrunda","Sr.","Arnold"],/*59*/["J.","K.","A."],/*60*/"Friedrich Fröbel Hauptschule",/*61*/"",/*62*/"Ill Be Bach",/*63*/"Sun Hollymetal",/*64*/"",/*65*/"",/*66*/"Dir Gazettel",/*67*/"Gaz.",/*68*/"Gaz",/*69*/"",/*70*/"",/*71*/"",/*72*/"",/*73*/"",/*74*/"",/*75*/"",/*76*/"",/*77*/"",/*78*/""]);
	
	// number of bibfields to be parsed later
	const numBibFields = exampleBibData.length;
	
	//const bibFields = Object.freeze([/*0*/"type",/*1*/"title",/*2*/"title_latex",/*3*/"author",/*4*/"author_latex",/*5*/"journal",/*6*/"journal_latex",/*7*/"journal_abbrev",/*8*/"journal_abbrev_latex",/*9*/"volume",/*10*/"issue",/*11*/"page",/*12*/"issn",/*13*/"year",/*14*/"month",/*15*/"doi",/*16*/"url",/*17*/"publisher",/*18*/"publisher_latex",/*19*/"archivePrefix",/*20*/"eprint",/*21*/"bibkey",/*22*/"date",/*23*/"start_page",/*24*/"end_page",/*25*/"note",/*26*/"school",/*27*/"school_latex", /*28*/"auth_initials", /*29*/"auth_initials_latex", /*30*/"query_summary", /*31*/"keywords", /*32*/"keywords_latex", /*33*/"abstract",/*34*/"abstract_latex",/*35*/"month_full",/*36*/\"access_year\",/*37*/\"access_month_abbrev\",/*38*/\"access_month_number\",/*39*/\"access_day\",/*40*/\"publisher_short\",/*41*/\"school_short\",/*42*/\"database\",/*43*/\"database_short\",/*44*/\"isbn\",/*45*/\"bibkey_custom\",/*46*/\"month_number\",/*47*/\"journal_abbrev_nodot\",/*48*/\"journal_abbrev_nodot_latex\",/*49*/\"channel\",/*50*/\"isbn_nodash\",/*51*/\"iso_date\",/*52*/\"urldate\",/*53*/\"lang_full\",/*54*/\"lang_iso1\",/*55*/\"lang_iso2t\",/*56*/\"lang_iso2b\",/*57*/\"lang_iso3\",/*58*/"author_mixed",/*59*/"auth_initials_mixed",/*60*/"school_mixed",/*61*/unused,/*62*/"title_mixed",/*63*/"publisher_mixed",/*64*/"keywords_mixed",/*65*/"abstract_mixed",/*66*/"journal_mixed",/*67*/"journal_abbrev_mixed",/*68*/"journal_abbrev_nodot_mixed",/*69*/"author_relaxed",/*70*/"auth_initials_relaxed"]);
	
	//variable to store option page tab id
	var optionPageId = null;
	var lastWorkingTabId = null;
	
	//flag that allows auto copy once if true
	var allowAutoCopy = false;
	var allowAutoDownload = false;
	
	
	/*common functions for all browsers*/
	
	// empty handler, do nothing
	function doNothing(message) {
		return;//blupp
	}
	
	// function to update display options
	function updateDisplayOptions(parseMode, options) {
		
		//return if parsemode and options not valid
		if (options == null || typeof(options) != 'object' || parseMode == null || parseMode < 0) return;
		
		//now get display options
		const dispOpts = BINData.getDisplayOptions();
		
		//figure out if parse mode should also be reset
		if (options.setParseMode != null) dispOpts.parseMode = parseMode;
		
		//now update all properties specific to parseMode if available
		const dispOptsArray = dispOpts.optionArray[parseMode];
		if (dispOptsArray != null && typeof(dispOptsArray) == 'object') {
			for (let option in options) {
				let value = options[option];
				if (dispOptsArray.hasOwnProperty(option) && value != null && value != undefined) {
					dispOptsArray[option] = value;
				}
			}
		}
		
		//save options in browser storage, trust that api will only overwrite existing entries
		saveOptions({ displayOptions: dispOpts}, doNothing);
	}
	
	// function to update general options
	function updateGeneralOptions(options) {
		
		//function to set bibkey format, using either a list or a format string
		function setBibkeyFormat(format) {
			
			//early out for invalid format
			if (format == null) return;
		
			//proceed depending on whether format is an array or a string. If an array, parse together with the string, otherwise parse the string to array and string
			if (typeof(format) == 'string') {
				format = BINParser.parseFormatString(format,BINData.getBibfieldNumbers());
				//if valid (re-)parse, reassign
				if (format != null) {
					BINData.setBibkeyFormat(format.array);
					BINData.setBibkeyFormatString(format.string);
				}
			}
		}
		
		//return if parsemode and options not valid
		if (options == null || typeof(options) != 'object') return;
			
		//now get general options
		const genOpts = BINData.getGeneralOptions();
		
		//now update all properties
		for (let option in options) {
			let value = options[option];
			if (genOpts.hasOwnProperty(option) && value != null && value != undefined) {
				if (option != "bibkeyFormatString") {
					genOpts[option] = value;
				} else {
					setBibkeyFormat(value);
				}
			}
		}
		
		//save options in browser storage, trust that api will only overwrite existing entries
		saveOptions({ generalOptions: genOpts}, doNothing);
	}
	
	// function to add,edit or replace redirection schemes
	function updateRedirectionSchemes(index,scheme,removeAll = false) {
		
		//get redirection schemes and their strings
		let schemes = BINData.getRedirectionSchemes(), schemeStrings = BINData.getRedirectionFormatStrings();
		
		//early out if no valid index array
		if (index == null || typeof(index) != 'number') return { index: -1 , currentScheme: schemes.currentScheme , scheme: null , formatString: null };
		
		//now proceed depending on combination of index, scheme and removeAll flags
		let temp = schemes.schemes.length;
		if (removeAll) {
			
			//reset schemes
			BINData.setRedirectionSchemes({ schemes: [] , currentScheme: -2 });
			BINData.setRedirectionFormats([]);
			BINData.setRedirectionFormatStrings([]);
			
			//set return value
			scheme = { index: -1 , currentScheme: -2 , scheme: null , formatString: null };
			
		} else if (index > -1 && index < temp) {
			
			//if index within valid range, remove (scheme == null) or edit
			if (scheme != null) {
				if (typeof(scheme) == 'object' && scheme.name != null && typeof(scheme.name) == 'string' && scheme.name.length > 0) {
					//edit scheme and format string if valid
					temp = schemes.schemes[index];
					const props = BINData.getRedirectionSchemeTemplate();
					for (let i = 0; i<props.length; ++i) {
						let prop = props[i][0];
						let value = scheme[prop];
						if (value != null && typeof(value) == props[i][1] && value != temp[prop]) {
							//reset scheme property
							temp[prop] = value;
						}
					}
					
					//sanitize white space replacement char
					let reparse = scheme.whiteSpaceReplacement;
					if (reparse.length > 1) {
						scheme.whiteSpaceReplacement = reparse.slice(0,1);
					}
					
					//reparse format if necessary
					reparse = scheme.formatString;
					if (reparse != schemeStrings[index]) {
						reparse = BINParser.parseFormatString(reparse,BINData.getBibfieldNumbers());
						if (reparse != null) {
							schemeStrings[index] = reparse.string;
							BINData.getRedirectionFormats()[index] = reparse.array;
						} else {
							schemeStrings[index] = "";
							BINData.getRedirectionFormats()[index] = ["Not available"];
						}
					}
					scheme = temp;
					temp = schemeStrings[index];
				} else {
					scheme = null; index = -1; temp = null;//indicate invalid attempt to update
				}
			} else {
				//remove scheme, format and format string
				schemes.schemes.splice(index,1);
				BINData.getRedirectionFormats().splice(index,1);
				schemeStrings.splice(index,1);
				
				//adjust current index if necessary
				if (index <= schemes.currentScheme) schemes.currentScheme--;
				if (schemes.currentScheme == -1) schemes.currentScheme = -2;
				
				//return values
				scheme = null; temp = null;
			}
			//set return value
			scheme = { index: index , currentScheme: schemes.currentScheme , scheme: scheme , formatString: temp };
			
		} else if (scheme != null && typeof(scheme) == 'object' && scheme.name != null && typeof(scheme.name) == 'string' && scheme.name.length > 0) {
			
			//otherwise, check if scheme is valid to add
			let valid = true;
			const props = BINData.getRedirectionSchemeTemplate();
			const newScheme = {};
			for (let i = 0; i<props.length; ++i) {
				let prop = props[i][0];
				let value = scheme[prop];
				if (value == null || typeof(value) != props[i][1]) {
					valid = false;
					break;
				} else {
					newScheme[prop] = value;
				}
			}
			
			//add scheme if valid
			if (valid) {
				
				//add clean scheme without additional unrecognized properties
				newScheme.formatString = scheme.formatString;
				scheme = newScheme;
								
				//sanitize white space replacement char
				valid = scheme.whiteSpaceReplacement;
				if (valid.length > 1) {
					scheme.whiteSpaceReplacement = valid.slice(0,1);
				}
				
				//reparse format string
				valid = BINParser.parseFormatString(scheme.formatString,BINData.getBibfieldNumbers());
				
				//add
				if (valid != null) {
					temp = valid.string;
					schemeStrings.push(temp);
					BINData.getRedirectionFormats().push(valid.array);
				} else {
					//indicate that redirection scheme does not work
					temp = "";
					schemeStrings.push(temp);
					BINData.getRedirectionFormats().push(["Not available"]);
				}
				index = schemes.schemes.length;
				schemes.schemes.push(scheme);
			} else {
				scheme = null; index = -1; temp = null;
			}
			
			//set return value
			scheme = { index: index , currentScheme: schemes.currentScheme , scheme: scheme , formatString: temp };
			
		} else {
			scheme = { index: -1 , currentScheme: schemes.currentScheme , scheme: null , formatString: null };
		}
		
		//save redirection schemes and format strings in browser storage, trust that api will only overwrite existing entries
		saveOptions({ redirectionSchemes: BINData.getRedirectionSchemes()}, doNothing);
		saveOptions({ redirectionSchemeFormatStrings: BINData.getRedirectionFormatStrings()}, doNothing);
				
		//return
		return scheme;
	}
	
	// function to add,edit or replace citation formats
	function updateCitationFormats(index,format,removeAll = false) {

		//get citation formats
		let formats = BINData.getCitationFormats();

		//early out if no valid index array or
		if (index == null || typeof(index) != 'number') return { index: -1 , currentFormat: formats.currentFormat , format: null , currentFormatSource: null  };
			
		//now proceed depending on combination of index, format and removeAll flags
		let temp = formats.formats.length;
		if (removeAll) {
			
			//reset formats
			BINData.setCitationFormats({ formats: [] , currentFormat: -1 });
			
			//set return value
			format = { index: -1 , currentFormat: -1 , format: null , currentFormatSource: null  };
			
		} else if (index > -1 && index < temp) {
			
			//if index within valid range, remove (format == null) or edit
			if (format != null) {
				
				if (typeof(format) == 'object' && format.name != null && typeof(format.name) == 'string' && format.name.length > 0 && format.extension != null && typeof(format.extension) == 'string' && format.extension.length > 0 && format.encoding != null && typeof(format.encoding) == 'string' && format.encoding.length > 0 && format.formatSource != null && (typeof(format.formatSource) == 'string' || typeof(format.formatSource) == 'object')) {
					
					//edit format name, extension, encoding
					formats.formats[index].name = format.name;
					formats.formats[index].extension = format.extension;
					formats.formats[index].encoding = format.encoding;
			
					//next validate if proper format array
					format = format.formatSource;

					//stringify if object
					if (typeof(format) == 'object') {
						try {
							format = JSON.stringify(format,null,'\t');
						} catch(error) {
							format = null;
						}
					}
					temp = format;
					if (format != null) {

						if (typeof(format) == "string") {
							format = BINParser.validateFormatSource(format,BINData.getBibfieldStrings(),BINData.getBibfieldNumbers());
						} else {
							format = null;
						}
					}
			
					if (format != null && typeof(format) == 'object') {
						temp = format.formatSource;
						formats.formats[index].formatArray = format.array;
					} else {
						temp = null;
					}
					format = { name: formats.formats[index].name , extension: formats.formats[index].extension , encoding: formats.formats[index].encoding };
					
				} else {
					format = { name: formats.formats[index].name , extension: formats.formats[index].extension , encoding: formats.formats[index].encoding }; 
					temp = null;//indicate invalid attempt to update
				}
			} else {
				//remove format
				formats.formats.splice(index,1);
				
				//adjust current index if necessary
				if (index <= formats.currentFormat) formats.currentFormat--;
				if (formats.currentFormat == -1) formats.currentFormat = -1;
			
				//get format source
				let newIndex = index;
				if (newIndex > 0) newIndex--;
				if (!(newIndex < 0)) {
					try {
						temp = JSON.stringify(formats.formats[newIndex].formatArray,null,'\t');
					} catch(error) {
						temp = "[\n\n]";
					}
				}
				
				//return values
				format = null;
			}

			//set return value
			format = { index: index , currentFormat: formats.currentFormat , format: format , currentFormatSource: temp };
			
		} else if (format != null && typeof(format) == 'object' && format.name != null && typeof(format.name) == 'string' && format.name.length > 0 && format.extension != null && typeof(format.extension) == 'string' && format.extension.length > 0 && format.encoding != null && typeof(format.encoding) == 'string' && format.encoding.length > 0 && format.formatSource != null) {
			
			//otherwise, add new format
			const newFormat = { name: format.name , extension: format.extension , encoding: format.encoding , formatArray: [] };
			
			//next validate if proper format array
			format = format.formatSource;

			//stringify if object
			if (typeof(format) == 'object') {
				try {
					format = JSON.stringify(format,null,'\t');
				} catch(error) {
					format = null;
				}
			}
			if (format != null) {
				if (typeof(format) == "string") {
					format = BINParser.validateFormatSource(format,BINData.getBibfieldStrings(),BINData.getBibfieldNumbers());
				} else if (Array.isArray(format)) {
					let newForm = [];
					format = BINParser.parseFormatArray(format,newForm,BINData.getBibfieldStrings(),BINData.getBibfieldNumbers());
					if (format != null) {
						try {
							temp = JSON.stringify(newForm,null,'\t');
						} catch(error) {
							temp = null;
						}
						if (temp != null) {
							format = { array: newForm , formatSource: temp };
						}
					}
				} else {
					format = null;
				}
			}
			if (format != null && typeof(format) == 'object') {
				temp = format.formatSource;
				newFormat["formatArray"] = format.array;
			} else {
				 temp = "[\n\n]";
			}
			format = { name: newFormat.name , extension: newFormat.extension , encoding: newFormat.encoding };
			
			//add to formats 
			formats.formats.push(newFormat);
			
			//set return value
			format = { index: index , currentFormat: formats.currentFormat , format: format , currentFormatSource: temp };
			
		} else {
			format = { index: -1 , currentFormat: formats.currentFormat , format: null , currentFormatSource: null };
		}
		
		//save citation formats in browser storage, trust that api will only overwrite existing entries
		saveOptions({ citationFormats: BINData.getCitationFormats()}, doNothing);
		
		//return
		return format;
	}
	
	// function to set redirection scheme
	function setRedirectionScheme(currentScheme,parsedData) {
		
		let schemes = BINData.getRedirectionSchemes();
		if (schemes == null || typeof(schemes) != 'object') return null; 
		
		//early out if no (valid) change
		if (currentScheme == null || typeof(currentScheme) != 'number' || currentScheme < -2 || currentScheme > schemes.schemes.length - 1) return null;
		
		//reset current active scheme
		schemes.currentScheme = currentScheme;
		
		//save redirection schemes in browser storage, trust that api will only overwrite existing entries
		saveOptions({ redirectionSchemes: schemes }, doNothing);
		
		//early out if parsedData not available
		if (parsedData == null || typeof(parsedData) != 'object') return null;
		
		//parse redirection link
		if (currentScheme > -1) {
			schemes = schemes.schemes[currentScheme];
			if (schemes != null) {
				schemes = BINParser.parseRedirectionLink(parsedData.bibFields,BINData.getCurrentRedirectionFormat(),schemes.whiteSpaceReplacement);
			}
		} else {
			schemes = null;
		}
		parsedData["redirectionLink"] = schemes;
		
		// return info
		return schemes;
	}
	
	// function to set citation format
	function setCitationFormat(currentFormat,parsedData) {
		
		let formats = BINData.getCitationFormats();
		if (formats == null || typeof(formats) != 'object') return null;
		
		//early out if no (valid) change
		if (currentFormat == null || typeof(currentFormat) != 'number' || currentFormat < -1 || currentFormat > formats.formats.length - 1) return null;
		
		//reset current active format
		formats.currentFormat = currentFormat;
		
		//save citation formats in browser storage, trust that api will only overwrite existing entries
		saveOptions({ citationFormats: formats }, doNothing);
		
		//early out if parsedData not available
		if (parsedData == null || typeof(parsedData) != 'object') return null;
		
		//parse citation format
		if (currentFormat > -1) {
			formats = formats.formats[currentFormat];
			if (formats != null && (formats = formats.formatArray) != null && Array.isArray(formats)) {
				formats = BINParser.applyFormat(formats,parsedData.bibFields,BINData.getBibfieldNumbers());
			} else {
				formats = null;
			}
		} else {
			formats = null;
		}
		
		// return parsed format
		return formats;
	}
	
	// function to flush all globals for new fetch
	function flushAllGlobals() {

		//flush parsed data for next fetch
		parsedData = { msgType: "background_bibdata_popup" , tab_id: "" , citation_download_status: 0  };
		
		//reset global prefselector object
		BINPrefselector = null;
		
		//remove any preformatting and prefselector script
		let element = document.getElementById("preformatting");
		if (element != null) element.parentNode.removeChild(element);
		element = document.getElementById("prefselecting");
		if (element != null) element.parentNode.removeChild(element);
	}

	// function to load preformatting script
	function loadAdjusterScripts(sourceList) {
		
		//script element ids and preformatting flag
		const elemIds = ["prefselecting","preformatting"];
		let preformatting = false;

		//if sources available, add scripts
		for (let i = 0; i<2; ++i) {
			let source = sourceList[i];
			if (source != null && source != "") {
				
				//add script object
				let scrObj = document.createElement( 'script' );
				
				//set prefselectorSource and id
				scrObj.setAttribute( 'src', source );
				scrObj.setAttribute( 'id', elemIds[i] );
				
				//append script, later assumed that prefselectorMsg is returned by prefselector script
				document.body.appendChild(scrObj);
				if (i == 1) preformatting = true;
			}
		}
		
		return preformatting;
	}
	
	// function to handle unparsed meta data
	function handleMetaData(metaData) {
		
		//first check whether there is any data to parse
		if (metaData == undefined || metaData == null) {
			onNotExtractable(null);
			return;
		} else {
			
			//make domain and top-level-domain accessible in link-formatting and citation preformatting
			metaData["citation_domain"] = parsedData["domain"] || "";
			metaData["citation_top_level_domain"] = parsedData["top_level_domain"] || "";
			
			//If dynamic download option and preformatting activated (SECURITY, only on trusted domains!), check if citation download link is available and send data back to extractor with formatted link. Otherwise simply parse data, store into "content" of parsedData
			const options = BINData.getGeneralOptions();
			if (options != null && options["dyn_download"]) {
					
				// signal popup that dynamic citation download is in principle active, but maybe not for this site
				parsedData["citation_download_status"] = 1;
				
				//get download link. Proceed with request only if link valid, and if preformatting activated (security reasons)
				let link = metaData["citation_download"];
				if (link != null && link != "" && parsedData["preformatting"]) {
					
					//format citation download link and request method
					let formatLink = BINPrefselector; 
					if (formatLink != null && typeof formatLink != 'undefined') {
						formatLink = formatLink.formatCitationLink;
						if (formatLink != null && typeof formatLink != 'undefined') {
							metaData["citation_download_method"] = "GET";
							link = formatLink(metaData,link);
							if (metaData["citation_download_method"] != "POST") metaData["citation_download_method"] = "GET";
						}
					}
					if (link != null && link != "") {
						
						// if formatting successful, signal popup that dynamic citation download is active for the given website. Status 2 means failed, status 3 means successful
						parsedData["citation_download_status"] = 2;
						
						//prepare info sent to extractor for citation download
						let timeout = options["dyn_download_timeout"];
						let requestBody = metaData["citation_download_requestbody"];
						formatLink = { msgType: "background_request_citation_download_extractor" , citation_download: link , citation_download_method: metaData["citation_download_method"] , citation_download_timeout: timeout , citation_download_requestbody: requestBody , citation_download_content_type: metaData["citation_download_content_type"] , citation_download_cookie: metaData["citation_download_cookie"] };
						
						//signal popup if an additional web request is happening. Also send timeout value
						sendMsg({ msgType: "background_clicking_citation_button_popup", timeout: timeout },doNothing);
						
						//now request citation download
						requestCitationDownload(parsedData, formatLink, metaData);
						
						//end function here in case of asynchronous citation download request
						return;
						
					}
				}
			}
			//if download not wanted, proceed directly with parsing the obtained meta data
			parseMetaData(null, metaData);
		}
	}
	
	// function to update bibkey
	function updateBibkey(parsedData) {
		
		//early out for invalid input
		if (parsedData == null || !Array.isArray(parsedData) || parsedData.length == 0) return;
		
		//if desired, replace by custom bibkey, otherwise reset to empty string
		parsedData[45] = "";
		if (BINData.getGeneralOptions().bibkeyFormatting) {
			let bibkey = BINParser.applyFormat(BINData.getBibkeyFormat(),parsedData);
			if (bibkey == null) return;
			bibkey = BINResources.sanitizeBibkey(bibkey,BINData.getGeneralOptions().bibkeyWhiteSpace);
			if (bibkey != null && bibkey.length > 0) parsedData[45] = bibkey;
		}
		
		//exit
		return;
	}
	
	// function to signal popup that data could not be extracted or that the popup must be reopened, different logic on Safari
	function onNotExtractable(error) {

        //send message
		sendMsg({msgType: "background_notextractable_popup"},doNothing);
	}
	
	
	//always listen to messages from injected scripts, popup uses handleMessage instead
	safari.application.addEventListener("message", handleMessage, false);

	//listen to update and close messages, and update cache upon them
	safari.application.addEventListener("close", updateCache, true);
	safari.application.addEventListener("beforeNavigate", updateCache, true);
	
	//listen to settings changes
	safari.extension.settings.addEventListener("change", openOptionPage, false);
	
	//container that caches parsed data from tabs. On safari, this needs to be an array in order to better find it. WHY THE HELL ARE THERE NO TAB IDS??????????????????????
	var parsedDataContainer = [];
	
	//function to update cache
	function updateCache(event) {
		if (BINData.isReady()) {
			let tab = event.target, length = parsedDataContainer.length, data = null;
			for (let i = 0; i<length; ++i) {
				data = parsedDataContainer[i];
				if (tab == data["tab_id"]) {
					parsedDataContainer.splice(i,1);
					break;
				}
			}
		}
	}
	
	//flush cache
	function flushCache() {
		parsedDataContainer = [];
	}
	
	// function to send messages emulated by accessing handleMessage in background page
	function sendMsg(message, handler) {
		safari.extension.popovers[0].contentWindow.BINPopup.handleMessage({name: "message_to_popup" , message: message});
	}
	
	//function to save options to storage
	function saveOptions(opts, handler) {
		let container = safari.extension.settings.getItem("optionsContainer");
		if (container == null || typeof(container) != 'object') {
			container = { displayOptions: null , generalOptions: null , redirectionSchemes: null , redirectionSchemeFormatStrings: null };
		}
		for (let option in opts) {
			let value = opts[option];
			if (value != null && value != undefined) {
				container[option] = value;
			}
		}
		safari.extension.settings.setItem("optionsContainer",container);
	}
	
	//function to react upon changes of global settings
	var optionPageTab = null; //variable to keep track of tab with option page
	function openOptionPage(event) {
		if (BINData.isReady()) {
			if (event.key == "dynDownload") {
				// if tab already exists, close it, to avoid two tabs with option page open!
				if (optionPageTab != null) optionPageTab.close(); 
				optionPageTab = safari.application.activeBrowserWindow.openTab();
				
				//get url of option page
				let optionPageURL = safari.extension.baseURI + "background/description.html";
				//get and add sanitized anchor
				let anchor = event.anchor;
				if (anchor != null && typeof(anchor) == 'string' && anchor.length > 0) optionPageURL += "#" + anchor;
				optionPageTab.url = optionPageURL;
				
				//to to option page
				optionPageTab.activate();
				safari.extension.popovers[0].hide();
			}
		}
	}
	
	// message handler, must be browser dependent due to MAC BULLSHIT ARCHITECTURE in Safari
	function handleMessage(request) {
		if (request.name == "message_to_background") {
			
			//get message
			request = request.message;
			
			//get current tab
			let tabInj = safari.application.activeBrowserWindow.activeTab;
			
			switch(request.msgType) {
				case "popup_retreive_bibdata_background":
					// inform injected script only if data is not already cached, otherwise update popup with cached value!
					if (BINData.isReady()) {
						
						//clear cache if reload button pressed!
						if(request.clear) updateCache({ target: tabInj });
						
						//check if already cached and simply update popup with cached value if stored. Otherwise, retreive from injected script. Unfortunately, there are no tab ids, so you need to store tab in an array to better search
						let data = null;
						let length = parsedDataContainer.length;
						for (let i = 0; i<length; ++i) {
							data = parsedDataContainer[i];
							if (data != null && tabInj == data["tab_id"]) {
								break;
							} else {
								data = null;
							}
						}
						if (data == null) {
							sendDataExtractionRequest(tabInj);
						} else {
							//update bibkey of cached data if wanted
							updateBibkey(data.bibFields);
							
							//update redirection link of cached data
							let scheme = BINData.getCurrentRedirectionScheme();
							if (scheme > -1) {
								scheme = BINData.getRedirectionSchemes().schemes[scheme].whiteSpaceReplacement;
							} else {
								scheme = "+";
							}
							data.redirectionLink = BINParser.parseRedirectionLink(data.bibFields,BINData.getCurrentRedirectionFormat(),scheme);
							
							sendMsg(data, doNothing);
						}
					}
					
					break;
					
				case "extractor_send_bibdata_background":
					// handle static meta data
					if (BINData.isReady()) {
						
						//add tab id to parsedData
						parsedData["tab_id"] = tabInj;
						
						//now decide what to do with meta data
						handleMetaData(request);
						
					}
					
					break;
					
				case "extractor_send_citation_download_background":
					// parse data, cache it, and then send to popup (in Safari, simply access popup)
					if (BINData.isReady()) {
											
						//get temporarily saved metaData
						let metaData = parsedData["metaData"];
						parsedData["metaData"] = null;
						
						//check download status. if -2, then try another request from global context. Otherwise parse meta data together with downloaded citation and send to popup (last step included in parseMetaData function!)
						let downloadData = request.downloadData;
						if (downloadData != null && downloadData["citation_download_status"] == -2) {
							try {
								let citation = new XMLHttpRequest();
								citation.onreadystatechange = function() {
									
									if (this.readyState == 4) {
										if (this.status == 200) {
											downloadData["citation_download"] = this.responseText.slice(0,200000);
											downloadData["citation_download_status"] = 3; //signal that the request has worked
											parseMetaData(downloadData, metaData);
										} else {
											parseMetaData(null, metaData);
										}
										
									}
								};
								citation.open(downloadData["citation_download_method"], downloadData["citation_download"], true);
								citation.timeout = downloadData["citation_download_timeout"];
								citation.responseType = 'text';
								citation.withCredentials = true;
								citation.send(downloadData["citation_download_requestbody"]);
							} catch(exception) {
								console.log(exception);
								parseMetaData(null, metaData);
							}
						} else {
							parseMetaData(downloadData, metaData);
						}
					}
					
					break;
					
				case "extractor_updated_tab":
					// update cache if injected script reports tab update (it is again a bit unintuitive to involve the injected script here. Why, Apple, is there no tab API???)
					if (BINData.isReady()) {
						
						//call update tab function
						updateCache(tabInj);
					}
					
					break;
					
				case "update_display_options_background":
					//update display option data
					if (BINData.isReady()) updateDisplayOptions(request.parseMode,request.options);
					
					break;
					
				case "request_options_background":
					//send current display options and bibfields back to popup (in Safari, simply access it)
					if (BINData.isReady()) {
						
						//prepare response
						const response = { msgType: "background_send_display_options_popup" , displayOptions: BINData.getDisplayOptions() , generalOptions: BINData.getGeneralOptions() , redirectionSchemes: BINData.getRedirectionSchemes() };
						
						//add format strings for option page
						if (request.getFormatStrings != null && request.getFormatStrings) response["redirectionSchemeFormatStrings"] = BINData.getRedirectionFormatStrings();
						
						//send response
						sendMsg( response , doNothing );
					}
					
					break;
				case "set_redirection_scheme_background":
					//reset and reparse redirection link
					if (BINData.isReady()) {
						
						//set new scheme
						let scheme = request.tab;
						
						//find in cache
						let length = parsedDataContainer.length, data = null;
						if (scheme != null) {
							for (let i = 0; i<length; ++i) {
								data = parsedDataContainer[i];
								if (data["tab_id"] == scheme) {
									scheme = data;
									break;
								}
							}
						}
						
						//if not yet in cache
						if (scheme == null) scheme = parsedData;
				
						//set redirection scheme
						scheme = setRedirectionScheme(request.currentScheme,scheme);
						
						//send back link if reset
						if (scheme != null) {
							sendMsg( { msgType: "background_redirection_link_popup" , link: scheme } , doNothing );
						} else {
							sendMsg( { msgType: "background_redirection_link_popup" , received: true } , doNothing );
						}
					}
					
					break;
				case "optionpage_request_options_background":
					
					//prepare response
					const response = { msgType: "background_send_options_optionpage" , displayOptions: BINData.getDisplayOptions() , generalOptions: BINData.getGeneralOptions() , redirectionSchemes: BINData.getRedirectionSchemes() };
					
					//add format strings for option page
					if (request.getFormatStrings != null && request.getFormatStrings) response["redirectionSchemeFormatStrings"] = BINData.getRedirectionFormatStrings();
					
					//send current options to option page tab
					if (BINData.isReady() && optionPageTab != null) optionPageTab.page.dispatchMessage("message_to_optionpage", response);
					
					break;
					
				case "update_options_background":				
					//update general option data
					if (BINData.isReady()) updateGeneralOptions(request.options);
					
					break;
				case "test_bibkeyformat_background":
					//update general option data and send back message to signal that it is ready
					if (BINData.isReady()) {
						let formatString = request.options.bibkeyFormatString;
						let exampleBibkey = null;
						if (formatString != BINData.getBibkeyFormatString()) {
							exampleBibkey = BINParser.parseFormatString(formatString,BINData.getBibfieldNumbers());
							if (exampleBibkey != null) {
								exampleBibkey = exampleBibkey.array;
							}
						} else {
							exampleBibkey = BINData.getBibkeyFormat();
						}
						exampleBibkey = BINResources.sanitizeBibkey(BINParser.applyFormat(exampleBibkey,exampleBibData),BINData.getGeneralOptions().bibkeyWhiteSpace);
						
						//send current bibkey format info back
						if (BINData.isReady() && optionPageTab != null) optionPageTab.page.dispatchMessage("message_to_optionpage", { msgType: "background_send_bibkeyformat_optionpage", exampleBibkey: exampleBibkey });
					}
					
					break;
				case "update_bibkeyformat_background":
					//update general option data and send back message to signal that it is ready
					if (BINData.isReady()) {
						updateGeneralOptions(request.options);
						
						//send current bibkey format info back
						if (BINData.isReady() && optionPageTab != null) optionPageTab.page.dispatchMessage("message_to_optionpage", { msgType: "background_send_bibkeyformat_optionpage", bibkeyFormatString: BINData.getBibkeyFormatString() });
					}
					
					break;
				case "popup_open_option_page_background":
					if (BINData.isReady()) {
						openOptionPage(request);
					}
					
					break;
				case "update_redirection_schemes_background":
					//update redirection schemes
					if (BINData.isReady()) {
						//update redirection schemes in background
						let success = updateRedirectionSchemes(request.index, request.scheme);
						
						//send back updated redirection schemes
						if (success != null && BINData.isReady() && optionPageTab != null) {
							optionPageTab.page.dispatchMessage("message_to_optionpage", { msgType: "background_redirection_link_optionpage" , index: success.index , currentScheme: success.currentScheme , scheme: success.scheme , formatString: success.formatString });
						}
					}
					
					break;
			}
		}
	}

	// take working tab and prepare data extraction or send parsed data to popup if cached! Different logic on Safari
	function sendDataExtractionRequest(tab) {
		
		//return immediately if no tab specified
		if (tab == undefined || tab == null || tab == "") {
			onNotExtractable(null);
			return;
		}
		
		//return immediately if url invalid
		let curURL = tab.url;
		if (curURL.search(/^http/) == -1) {
			onNotExtractable(null);
			return;
		}
			
		//flush all globals to prepare request
		flushAllGlobals();
		
		// find adjuster scripts from url, depending on whether url rewrite adjuster active or not
		let prefselector = BINData.getGeneralOptions();
		if (prefselector.urlCorrection == true) {
			prefselector = BINURLMatcher.getAdjusters(curURL,BINData.getUrlSpecificAdjusterList(),prefselector.urlCorrectionScheme,true,prefselector.urlCorrectionInsensitive);
		} else {
			prefselector = BINURLMatcher.getAdjusters(curURL,BINData.getUrlSpecificAdjusterList());
		}
		
		//if url registered, make another xml request to obtain prefselectors and load preformatting script, and then request data from content script in a separate step. Otherwise, simply request data from content script
		parsedData["preformatting"] = false;
		if (prefselector != null) {
			
			//save domain and top-level domain temporarily in parsedData
			parsedData["domain"] = prefselector.domain;
			parsedData["top_level_domain"] = prefselector.top;
			
			//temporarily save names for preformatting script and prefselector script
			curURL = prefselector.preformatter;
			prefselector = prefselector.prefselector;
			
			//preformatting script
			if (curURL != null && curURL != "") curURL = "" + safari.extension.baseURI + "background/preformatters/" + curURL + ".js";
			
			//prefselector script
			if (prefselector != null && prefselector != "") prefselector = safari.extension.baseURI + "extractors/prefselectors/" + prefselector + ".js";
			
			//load scripts
			parsedData["preformatting"] = loadAdjusterScripts([prefselector,curURL]);
			
		}
		
		//extract data once prefselecting script is either loaded or determined to not be available
		prefselector = document.getElementById("prefselecting");
		if (prefselector != null) {
			prefselector.onload = function () {
				
				//set preferred selectors
				let prefselectorMsg;
				if (BINPrefselector == null || typeof BINPrefselector == 'undefined') {
					prefselectorMsg = { msgType: "background_request_bibdata_extractor" };
				} else {
					prefselectorMsg = BINPrefselector.prefselectorMsg;
					if (prefselectorMsg == null || typeof(prefselectorMsg) != 'object') prefselectorMsg = {};
					
					// add msgType if not already included
					prefselectorMsg["msgType"] = "background_request_bibdata_extractor";
				}
				
				//dispatch message
				tab.page.dispatchMessage("message_to_extractor", prefselectorMsg);
			};
		} else {
			tab.page.dispatchMessage("message_to_extractor", { msgType: "background_request_bibdata_extractor" });	
		}
	}
	
	//parse meta data and send to popup, not possible to send messages to popup on Safari
	function parseMetaData(downloadData, metaData) {
		
		//proceed only if metaData available
		if (metaData == null || typeof(metaData) != 'object') {
			onNotExtractable(null);
			return;
		}
			
		//set default values for citation download properties
		metaData["citation_download"] = "";
		metaData["citation_download_status"] = 1;
		
		if (downloadData != null && typeof(downloadData) == 'object') {
			
			// copy download data into meta data, so that it can be used in parser
			metaData["citation_download"] = downloadData["citation_download"];
			metaData["citation_download_timeout"] = downloadData["citation_download_timeout"];
			downloadData = downloadData["citation_download_status"];
			
			//indicate whether download has worked
			if (downloadData != null && downloadData != undefined && downloadData > 0) {
				metaData["citation_download_status"] = downloadData;
				parsedData["citation_download_status"] = downloadData;
			}
		}
		
		// fill bibFields array with empty strings, numBibField is a constant defined above
		const bibFields = [];
		for (let i = 0; i<numBibFields; ++i) {
			bibFields[i] = "";
		}
		parsedData["bibFields"] = bibFields;
		
		// parse 
		BINParser.parseMetaData(metaData, parsedData);
		
		// suppress citation url if suppression option checked
		if (BINData.getGeneralOptions().suppressUrl) parsedData.bibFields[16] = "";
		
		// update bibkey if custom bibkey option checked
		updateBibkey(parsedData.bibFields);
		
		// set redirection link
		let scheme = BINData.getCurrentRedirectionScheme();
		if (scheme > -1) {
			scheme = BINData.getRedirectionSchemes().schemes[scheme].whiteSpaceReplacement;
		} else {
			scheme = "+";
		}
		parsedData["redirectionLink"] = BINParser.parseRedirectionLink(parsedData.bibFields,BINData.getCurrentRedirectionFormat(),scheme);
		
		//add data to data container
		parsedDataContainer.push(parsedData);
		
		//send data to popup
		sendMsg(parsedData, doNothing);
	}
	
	// function to signal citation download request to content script
	function requestCitationDownload(parsedData, downloadInstructions, metaData) {
		// temporarily save already obtained meta data
		parsedData["metaData"] = metaData;
		
		// initiate citation download request
		parsedData["tab_id"].page.dispatchMessage("message_to_extractor", downloadInstructions);
	}
	
	// return message handler only necessary for Safari, for the popup to communicate with the background (TODO: fix in a better way)
	return Object.freeze({
		handleMessage : handleMessage
	}); //end return
}());
