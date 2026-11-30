export const EstatusOperacionTecnico = [
    {
        cveEstatusOperacion: 7,
        descEstatusOperacion: "Activo"
    },
    {
        cveEstatusOperacion: 8,
        descEstatusOperacion: "Inactivo"
    },
]

export enum Insumos {
    Quinclorac = 21,
    OtrosInsumos = 22,
    NA = 23
}

export const ListOtrosInsumosFrijol: number[] = [24, 26, 34, 42, 49, 69, 74, 83, 89, 98, 107, 111, 119, 128, 141, 144, 194, 196, 204, 212, 219];
export const ListNAInsumosFrijol: number[] = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 50, 51, 52, 53, 54, 55, 108, 109, 145, 146, 147, 148, 149, 150, 151, 152, 153, 154, 155, 156, 157, 158, 159, 160, 161, 162, 163, 164, 165, 166, 167, 168, 169, 170, 171, 172, 173, 174, 175, 176, 177, 178, 179, 180, 181, 182, 183, 184, 185, 186, 220, 221, 222, 223, 224, 225]
export enum EtapasMaiz {
    ACONDICIONAMIENTO_DEL_PREDIO = 1,
    MANEJO_NUTRICIONAL_DEL_CULTIVO = 2,
    MANEJO_DE_PLANTAS_NO_DESEADAS = 3,
    MANEJO_FITOSANITARIO = 4,
    RIEGOS = 5,
    LABORES_CULTURALES = 6,
    COSECHA = 7,
    SIEMBRA = 8,
    OTROS_GASTOS = 9
}

export enum EtapasFrijol {
    ACONDICIONAMIENTO_DEL_PREDIO = 1,
    MANEJO_NUTRICIONAL_DEL_CULTIVO = 2,
    MANEJO_DE_PLANTAS_NO_DESEADAS = 3,
    MANEJO_FITOSANITARIO = 4,
    RIEGOS = 5,
    LABORES_CULTURALES = 6,
    COSECHA = 7,
    SIEMBRA = 8,
    OTROS_GASTOS = 9
}


export enum MielSistema {
    APIS = 1,
    MELIPONINOS = 2
}