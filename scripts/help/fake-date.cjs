// Shifts this process's clock to FAKE_NOW (time keeps running).
const real = Date;
const offset = new real(process.env.FAKE_NOW).getTime() - real.now();
globalThis.Date = class Date extends real {
  constructor(...args) {
    if (args.length) super(...args);
    else super(real.now() + offset);
  }
  static now() {
    return real.now() + offset;
  }
  // Next copies only what the class has itself.
  static parse = real.parse;
  static UTC = real.UTC;
};
