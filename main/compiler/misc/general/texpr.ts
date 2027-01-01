import { OperFEA, PET as P } from "./tokens.ts";

type TXP = Partial<Record<P | '*', Partial<Record<P | '*', P | '*'>>>> | P;

export const TEXPRS: Record<typeof OperFEA[number], TXP> = {
    Plus: {
        "Number": {
            "Number": "Number",
            "String": "String",
            "Array": "Array",
        },
        "String": {
            "Number": "String",
            "String": "String",
            "Array": "Array"
        },
        "Array": {
            "*": "Array"
        },
        "Association": {
            "Association": "Association"
        },
        "Procedure": {
            "Procedure": "Procedure"
        },
        "*": {
            "Array": "Array"
        }
    },

    Hyphen: {
        "Number": {
            "Number": "Number",
            "Array": "Array"
        },
        "String": {
            "String": "String",
            "Number": "String"
        },
        "Array": {
            "Number": "Array",
            "Array": "Array"
        },
        "Association": {
            "Number": "Association",
            "Association": "Association"
        }
    },

    Asterisk: {
        "Number": {
            "Number": "Number",
            "String": "String",
            "Array": "Array"
        },
        "String": {
            "Number": "String"
        },
        "Array": {
            "Number": "Array",
            "Array": "Array"
        }
    },

    ForwardSlash: {
        "Number": {
            "Number": "Number"
        },
        "String": {
            "Number": "String"
        },
        "Array": {
            "Number": "Array"
        },
        "Association": {
            "Number": "Association"
        }
    },

    Power: {
        "Number": {
            "Number": "Number"
        },
        "Array": {
            "Number": "Array"
        }
    },

    Modu: {
        "Number": {
            "Number": "Number"
        }
    },

    And: "Boolean",
    Or: "Boolean",
    Equ: "Boolean",
    Ineq: "Boolean",

    RightAngleBracket: {
        "Number": {
            "Number": "Boolean"
        },
        "String": {
            "String": "Boolean"
        }
    },

    LeftAngleBracket: {
        "Number": {
            "Number": "Boolean"
        },
        "String": {
            "String": "Boolean"
        }
    },

    GreaterThanOrEqualTo: {
        "Number": {
            "Number": "Boolean"
        },
        "String": {
            "String": "Boolean"
        }
    },

    LessThanOrEqualTo: {
        "Number": {
            "Number": "Boolean"
        },
        "String": {
            "String": "Boolean"
        }
    },

    DivisibleBy: {
        "Number": {
            "Number": "Boolean"
        }
    },

    Array: {
        "Array": {
            "Number": "*"
        }
    },

    ObjAcc: {
        "Relative": {
            "Literal": "Relative"
        },
        "Literal": {
            "Literal": "Relative"
        }
    },

    ValAcc: {
        "Relative": {
            "Literal": "*"
        },
        "Literal": {
            "Literal": "*"
        }
    }
};
