import { latexToJson } from '../src/index';

describe('latexToJson', () => {
  it('should return a defined object', () => {
    const latex = `
      \section{Introduction}
      This is the introduction.
    `;

    const json = latexToJson(latex);
    expect(json).toBeDefined();
  });
});

