// BAC text analysis methodology: structure and summary are separate student tasks.
export const METHOD = [
  { title: "1. Introduction", items: ["Give the title, author and source only when they are provided.", "Say what kind of text it is and give its main idea."] },
  { title: "2. Structure and Summary", items: [
    "TEXT STRUCTURE: Start by saying: “This text can be divided into two/three parts.”",
    "For each part, give its line range and its main idea: “The first part goes from line X down to line Y. It is about…” Then do the same for the second and third parts.",
    "Use printed line numbers when available. If they are not printed, use the original visual lines preserved from the uploaded PDF or photo. Never use paragraph numbers as line references. If the original visual line layout was not preserved, ask for the original PDF or a clear photo instead of guessing.",
    "SUMMARY PROPER: In a separate paragraph, reuse and connect the main ideas of all the parts to summarise the whole text in your own words.",
    "Do not mix the part-by-part structure with the summary proper."
  ] },
  { title: "3. Commentary", items: ["Choose one to three important points.", "Explain them with short quotations from the text."] },
  { title: "4. Evaluation", items: ["Give your opinion.", "Explain why you agree or disagree."] },
  { title: "5. Branching out", items: ["Connect the topic to life around you: home, school, city or country."] },
];

// The official BAC guide requires these five steps, in this exact order.
export const IMAGE_METHOD = [
  { title: "1. Identification or Presentation", items: ["Give the title only if it is shown.", "Name the document: photograph, drawing/cartoon, advert or magazine cover.", "Give the source and author only if they are shown."] },
  { title: "2. Description", items: ["Say what you can see: people, objects, place and colours.", "Say where things are: left, right, centre, top or bottom.", "Describe actions with is/are + verb-ing. Do not explain the meaning yet."] },
  { title: "3. Interpretation or Commentary", items: ["Give the main theme and topic.", "Explain the message using details you can see.", "For a cartoon: explain the joke or criticism only when clear.", "For an advert: say if it informs, promotes or sells. Mention visible product, logo or slogan.", "For a cover: link the main picture to its headlines.", "Use maybe or perhaps when you are not sure."] },
  { title: "4. Evaluation", items: ["Give your opinion in one or two sentences.", "Give a reason. You can say: funny, sad, interesting, shocking or useful."] },
  { title: "5. Branching out", items: ["Connect the topic to your home, school, city or country.", "You can say: “This picture reminds me of…” or “In Gabon…”"] },
];
