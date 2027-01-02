#pragma once

#include "record.hpp"

namespace threshold {

constexpr DWORD modelDef = 5, modelRequest = 8;

// Keep optional strings out of the per-frame telemetry definition.
// Repeating this also covers reloads of the same aircraft.
inline bool requestModel(HANDLE sim) {
    for (auto field : {"ATC MODEL","TITLE"})
        if (FAILED(SimConnect_AddToDataDefinition(sim,modelDef,field,nullptr,SIMCONNECT_DATATYPE_STRING128)))
            return false;
    return SUCCEEDED(SimConnect_RequestDataOnSimObject(sim,modelRequest,modelDef,
                     SIMCONNECT_OBJECT_ID_USER_AIRCRAFT,SIMCONNECT_PERIOD_SECOND));
}

inline std::optional<Aircraft> readModel(const SIMCONNECT_RECV_SIMOBJECT_DATA& packet, DWORD size) {
    struct ModelData { char model[128], title[128]; } data;
    if (packet.dwDefineCount != 2 || size < sizeof(packet)-sizeof(packet.dwData)+sizeof(data)) return {};
    std::memcpy(&data,&packet.dwData,sizeof(data));
    data.model[127] = data.title[127] = 0;
    // ATC MODEL normally groups liveries. Some aircraft supply the localization
    // key itself (e.g. TT:ATCCOM.AC_MODEL_A320.0.text) or only a TITLE.
    std::string model = data.model;
    const auto key = model.find("AC_MODEL");
    if (key != std::string::npos) {
        model.erase(0,key+8);
        model.erase(0,model.find_first_not_of(" _"));
        model = model.substr(0,model.find(".0."));
    }
    const Aircraft result = Aircraft::label(model);
    return result.name[0] ? result : Aircraft::label(data.title);
}

} // namespace threshold
